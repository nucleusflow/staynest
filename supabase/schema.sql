-- =============================================================================
-- STAYNEST — Complete Supabase PostgreSQL Schema, RLS Policies & Sample Data
-- Academic Project: BCA 5th Semester Hotel Booking Web Application
--
-- HOW TO RUN:
--   1. Open your Supabase Dashboard -> SQL Editor -> New Query.
--   2. Paste the entire contents of this file and click "Run".
--   3. To promote an account to Admin after signup, run:
--        UPDATE public.profiles SET role = 'admin' WHERE email = 'your@email.com';
-- =============================================================================

-- Enable pgcrypto for gen_random_uuid() (usually already enabled in Supabase)
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. TABLES
-- -----------------------------------------------------------------------------

-- 1.1 Profiles (extends Supabase auth.users with application metadata & role)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL CHECK (char_length(trim(full_name)) >= 2),
  email TEXT NOT NULL UNIQUE,
  phone TEXT DEFAULT '' CHECK (phone = '' OR phone ~ '^[+]?[0-9\s\-]{7,18}$'),
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 1.2 Hotels
CREATE TABLE IF NOT EXISTS public.hotels (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL CHECK (char_length(trim(name)) >= 2),
  city TEXT NOT NULL CHECK (char_length(trim(city)) >= 2),
  state TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL CHECK (char_length(trim(address)) >= 5),
  description TEXT NOT NULL CHECK (char_length(trim(description)) >= 15),
  star_rating NUMERIC(2,1) NOT NULL CHECK (star_rating >= 1 AND star_rating <= 5),
  guest_rating NUMERIC(2,1) NOT NULL DEFAULT 4.5 CHECK (guest_rating >= 1 AND guest_rating <= 5),
  main_image TEXT NOT NULL,
  gallery_images TEXT[] NOT NULL DEFAULT '{}',
  amenities TEXT[] NOT NULL DEFAULT '{}',
  check_in_time TEXT NOT NULL DEFAULT '2:00 PM',
  check_out_time TEXT NOT NULL DEFAULT '11:00 AM',
  is_featured BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 1.3 Rooms
CREATE TABLE IF NOT EXISTS public.rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id UUID NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
  room_name TEXT NOT NULL CHECK (char_length(trim(room_name)) >= 2),
  price_per_night NUMERIC(10,2) NOT NULL CHECK (price_per_night > 0),
  max_guests INTEGER NOT NULL CHECK (max_guests >= 1 AND max_guests <= 12),
  total_rooms INTEGER NOT NULL CHECK (total_rooms >= 1 AND total_rooms <= 200),
  image_url TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 1.4 Bookings
CREATE TABLE IF NOT EXISTS public.bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_reference TEXT NOT NULL UNIQUE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  hotel_id UUID NOT NULL REFERENCES public.hotels(id) ON DELETE RESTRICT,
  room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE RESTRICT,
  guest_name TEXT NOT NULL CHECK (char_length(trim(guest_name)) >= 2),
  guest_email TEXT NOT NULL CHECK (guest_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  guest_phone TEXT NOT NULL CHECK (char_length(trim(guest_phone)) >= 7),
  special_requests TEXT NOT NULL DEFAULT '',
  check_in DATE NOT NULL,
  check_out DATE NOT NULL,
  guests INTEGER NOT NULL CHECK (guests >= 1 AND guests <= 12),
  nights INTEGER NOT NULL CHECK (nights >= 1),
  total_price NUMERIC(12,2) NOT NULL CHECK (total_price > 0),
  booking_status TEXT NOT NULL DEFAULT 'Confirmed' CHECK (booking_status IN ('Pending', 'Confirmed', 'Cancelled')),
  payment_status TEXT NOT NULL DEFAULT 'Simulated Paid' CHECK (payment_status IN ('Pending', 'Simulated Paid', 'Refunded (Simulated)')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_valid_dates CHECK (check_out > check_in)
);

-- 1.5 Reviews
CREATE TABLE IF NOT EXISTS public.reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewer_name TEXT NOT NULL DEFAULT 'Guest',
  hotel_id UUID NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment TEXT NOT NULL CHECK (char_length(trim(comment)) >= 5),
  is_sample BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- 2. INDEXES FOR PERFORMANCE
-- -----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_hotels_city ON public.hotels (lower(city));
CREATE INDEX IF NOT EXISTS idx_hotels_star_rating ON public.hotels (star_rating);
CREATE INDEX IF NOT EXISTS idx_rooms_hotel_id ON public.rooms (hotel_id);
CREATE INDEX IF NOT EXISTS idx_bookings_user_id ON public.bookings (user_id);
CREATE INDEX IF NOT EXISTS idx_bookings_room_dates ON public.bookings (room_id, check_in, check_out)
  WHERE booking_status <> 'Cancelled';
CREATE INDEX IF NOT EXISTS idx_reviews_hotel_id ON public.reviews (hotel_id);

-- -----------------------------------------------------------------------------
-- 3. HELPER FUNCTIONS & TRIGGERS
-- -----------------------------------------------------------------------------

-- 3.1 Automatically create a profile when a new user registers via Supabase Auth
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, phone, role)
  VALUES (
    NEW.id,
    COALESCE(NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''), split_part(NEW.email, '@', 1)),
    NEW.email,
    COALESCE(trim(NEW.raw_user_meta_data ->> 'phone'), ''),
    'user'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 3.2 Role check helper (SECURITY DEFINER avoids recursive RLS evaluation)
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$;

-- 3.3 Check available rooms for a specific date range
CREATE OR REPLACE FUNCTION public.get_room_availability(
  p_room_id UUID,
  p_check_in DATE,
  p_check_out DATE
)
RETURNS INTEGER
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_total INTEGER;
  v_booked INTEGER;
BEGIN
  IF p_check_out <= p_check_in THEN
    RETURN 0;
  END IF;

  SELECT total_rooms INTO v_total FROM public.rooms WHERE id = p_room_id;
  IF NOT FOUND THEN
    RETURN 0;
  END IF;

  SELECT COUNT(*) INTO v_booked
  FROM public.bookings
  WHERE room_id = p_room_id
    AND booking_status <> 'Cancelled'
    AND check_in < p_check_out
    AND check_out > p_check_in;

  RETURN GREATEST(0, v_total - v_booked);
END;
$$;

-- 3.4 ATOMIC CONCURRENCY-SAFE BOOKING CREATION (row lock prevents overbooking!)
CREATE OR REPLACE FUNCTION public.create_booking_safe(
  p_hotel_id UUID,
  p_room_id UUID,
  p_guest_name TEXT,
  p_guest_email TEXT,
  p_guest_phone TEXT,
  p_check_in DATE,
  p_check_out DATE,
  p_guests INTEGER,
  p_special_requests TEXT DEFAULT ''
)
RETURNS public.bookings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID;
  v_room RECORD;
  v_overlapping INTEGER;
  v_nights INTEGER;
  v_total_price NUMERIC(12,2);
  v_ref TEXT;
  v_booking public.bookings;
BEGIN
  -- Ensure authenticated caller
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to create a booking.';
  END IF;

  -- Date validations
  IF p_check_in < CURRENT_DATE THEN
    RAISE EXCEPTION 'Check-in date cannot be in the past.';
  END IF;
  IF p_check_out <= p_check_in THEN
    RAISE EXCEPTION 'Check-out date must be after check-in date.';
  END IF;

  -- Guest info validation
  IF char_length(trim(COALESCE(p_guest_name, ''))) < 2 THEN
    RAISE EXCEPTION 'Please enter a valid guest name.';
  END IF;
  IF COALESCE(p_guest_email, '') !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN
    RAISE EXCEPTION 'Please enter a valid email address.';
  END IF;
  IF char_length(trim(COALESCE(p_guest_phone, ''))) < 7 THEN
    RAISE EXCEPTION 'Please enter a valid phone number.';
  END IF;

  -- Lock the specific room row for the duration of this transaction so two
  -- concurrent users cannot reserve the last available room simultaneously.
  SELECT * INTO v_room
  FROM public.rooms
  WHERE id = p_room_id AND hotel_id = p_hotel_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Selected room does not exist for this hotel.';
  END IF;

  IF p_guests < 1 OR p_guests > v_room.max_guests THEN
    RAISE EXCEPTION 'Guest count must be between 1 and % for this room.', v_room.max_guests;
  END IF;

  -- Count overlapping non-cancelled bookings
  SELECT COUNT(*) INTO v_overlapping
  FROM public.bookings
  WHERE room_id = p_room_id
    AND booking_status <> 'Cancelled'
    AND check_in < p_check_out
    AND check_out > p_check_in;

  IF v_overlapping >= v_room.total_rooms THEN
    RAISE EXCEPTION 'No rooms of this type are available for the selected dates. Please choose different dates or another room.';
  END IF;

  -- Server-authoritative pricing (never trust client-submitted total)
  v_nights := (p_check_out - p_check_in);
  v_total_price := v_nights * v_room.price_per_night;
  v_ref := 'SN-' || to_char(CURRENT_DATE, 'YYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));

  INSERT INTO public.bookings (
    booking_reference, user_id, hotel_id, room_id,
    guest_name, guest_email, guest_phone, special_requests,
    check_in, check_out, guests, nights, total_price,
    booking_status, payment_status
  ) VALUES (
    v_ref, v_user_id, p_hotel_id, p_room_id,
    trim(p_guest_name), lower(trim(p_guest_email)), trim(p_guest_phone), trim(COALESCE(p_special_requests, '')),
    p_check_in, p_check_out, p_guests, v_nights, v_total_price,
    'Confirmed', 'Simulated Paid'
  )
  RETURNING * INTO v_booking;

  RETURN v_booking;
END;
$$;

-- 3.5 Safe booking cancellation (blocks cancelling already-cancelled bookings)
CREATE OR REPLACE FUNCTION public.cancel_booking_safe(p_booking_id UUID)
RETURNS public.bookings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_booking public.bookings;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  SELECT * INTO v_booking
  FROM public.bookings
  WHERE id = p_booking_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Booking not found.';
  END IF;

  IF v_booking.user_id <> auth.uid() AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'You are not authorized to cancel this booking.';
  END IF;

  IF v_booking.booking_status = 'Cancelled' THEN
    RAISE EXCEPTION 'This booking has already been cancelled.';
  END IF;

  IF v_booking.check_out < CURRENT_DATE AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Past stays cannot be cancelled.';
  END IF;

  UPDATE public.bookings
  SET booking_status = 'Cancelled',
      payment_status = 'Refunded (Simulated)'
  WHERE id = p_booking_id
  RETURNING * INTO v_booking;

  RETURN v_booking;
END;
$$;

-- -----------------------------------------------------------------------------
-- 4. ROW LEVEL SECURITY (RLS) POLICIES
-- -----------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hotels   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rooms    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews  ENABLE ROW LEVEL SECURITY;

-- PROFILES
DROP POLICY IF EXISTS "Users can view own profile or admin" ON public.profiles;
CREATE POLICY "Users can view own profile or admin"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id OR public.is_admin());

DROP POLICY IF EXISTS "Users can update own basic profile" ON public.profiles;
CREATE POLICY "Users can update own basic profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (
    auth.uid() = id
    AND role = (SELECT role FROM public.profiles WHERE id = auth.uid())
  );

DROP POLICY IF EXISTS "Admins can update any profile" ON public.profiles;
CREATE POLICY "Admins can update any profile"
  ON public.profiles FOR UPDATE
  USING (public.is_admin());

-- HOTELS (public read, admin write)
DROP POLICY IF EXISTS "Public can browse hotels" ON public.hotels;
CREATE POLICY "Public can browse hotels"
  ON public.hotels FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Admins can insert hotels" ON public.hotels;
CREATE POLICY "Admins can insert hotels"
  ON public.hotels FOR INSERT
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can update hotels" ON public.hotels;
CREATE POLICY "Admins can update hotels"
  ON public.hotels FOR UPDATE
  USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete hotels" ON public.hotels;
CREATE POLICY "Admins can delete hotels"
  ON public.hotels FOR DELETE
  USING (public.is_admin());

-- ROOMS (public read, admin write)
DROP POLICY IF EXISTS "Public can view rooms" ON public.rooms;
CREATE POLICY "Public can view rooms"
  ON public.rooms FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Admins can insert rooms" ON public.rooms;
CREATE POLICY "Admins can insert rooms"
  ON public.rooms FOR INSERT
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can update rooms" ON public.rooms;
CREATE POLICY "Admins can update rooms"
  ON public.rooms FOR UPDATE
  USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete rooms" ON public.rooms;
CREATE POLICY "Admins can delete rooms"
  ON public.rooms FOR DELETE
  USING (public.is_admin());

-- BOOKINGS (users see own; inserts go through create_booking_safe RPC)
DROP POLICY IF EXISTS "Users can view own bookings or admin" ON public.bookings;
CREATE POLICY "Users can view own bookings or admin"
  ON public.bookings FOR SELECT
  USING (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "Admins can update bookings" ON public.bookings;
CREATE POLICY "Admins can update bookings"
  ON public.bookings FOR UPDATE
  USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete bookings" ON public.bookings;
CREATE POLICY "Admins can delete bookings"
  ON public.bookings FOR DELETE
  USING (public.is_admin());

-- REVIEWS (public read, authenticated create own, admin delete)
DROP POLICY IF EXISTS "Public can read reviews" ON public.reviews;
CREATE POLICY "Public can read reviews"
  ON public.reviews FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Users can add own reviews" ON public.reviews;
CREATE POLICY "Users can add own reviews"
  ON public.reviews FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins can delete reviews" ON public.reviews;
CREATE POLICY "Admins can delete reviews"
  ON public.reviews FOR DELETE
  USING (public.is_admin());

-- -----------------------------------------------------------------------------
-- 5. DEMONSTRATION SAMPLE DATA (8 Indian Cities)
-- Clearly identified as sample academic data.
-- -----------------------------------------------------------------------------
INSERT INTO public.hotels (id, name, city, state, address, description, star_rating, guest_rating, main_image, gallery_images, amenities, check_in_time, check_out_time, is_featured)
VALUES
  (
    '11111111-1111-4111-8111-111111111101',
    'The Rajwada Courtyard',
    'Jaipur',
    'Rajasthan',
    '14 Civil Lines Road, Near Statue Circle, Jaipur 302006',
    'A restored nineteenth-century sandstone haveli offering quiet marble courtyards, carved jharokha balconies, regional Rajasthani dining, and tranquil evening lantern hospitality minutes from the Pink City.',
    5.0, 4.9,
    'assets/images/hotel-jaipur.jpg',
    ARRAY['assets/images/hotel-jaipur.jpg', 'assets/images/hero-heritage.jpg', 'assets/images/room-suite.jpg'],
    ARRAY['Wi-Fi', 'Swimming Pool', 'Restaurant', 'Parking', 'Air Conditioning', 'Spa'],
    '2:00 PM', '11:00 AM', true
  ),
  (
    '11111111-1111-4111-8111-111111111102',
    'Casa Solara Coast',
    'Goa',
    'Goa',
    '42 Benaulim Beach Lane, South Goa 403716',
    'An understated Indo-Portuguese coastal villa lined with coconut palms, limewashed verandas, and a calm turquoise lap pool a short stroll from the quiet sands of South Goa.',
    4.5, 4.8,
    'assets/images/hotel-goa.jpg',
    ARRAY['assets/images/hotel-goa.jpg', 'assets/images/room-suite.jpg', 'assets/images/hero-heritage.jpg'],
    ARRAY['Wi-Fi', 'Swimming Pool', 'Restaurant', 'Parking', 'Air Conditioning', 'Beach Access'],
    '2:00 PM', '11:00 AM', true
  ),
  (
    '11111111-1111-4111-8111-111111111103',
    'Vembanad Veranda House',
    'Kochi',
    'Kerala',
    '7 Fort Kochi Waterfront, Ernakulam, Kochi 682001',
    'Polished dark teak pavilions overlooking glassy backwaters and lush palms. Wake to gentle river breezes, traditional Kerala breakfast, and calm sunset boat charters.',
    4.5, 4.8,
    'assets/images/hotel-kochi.jpg',
    ARRAY['assets/images/hotel-kochi.jpg', 'assets/images/room-suite.jpg', 'assets/images/hotel-goa.jpg'],
    ARRAY['Wi-Fi', 'Restaurant', 'Parking', 'Air Conditioning', 'Waterfront Deck', 'Ayurveda'],
    '1:00 PM', '11:00 AM', true
  ),
  (
    '11111111-1111-4111-8111-111111111104',
    'Deodar Ridge Lodge',
    'Manali',
    'Himachal Pradesh',
    'Upper Old Manali Road, Near Manu Temple, Manali 175131',
    'A warm stone and cedar mountain retreat framed by misty Himalayan pines and snow-dusted peaks. Designed for slow mornings, hearthside reading, and alpine trail walks.',
    4.0, 4.7,
    'assets/images/hotel-manali.jpg',
    ARRAY['assets/images/hotel-manali.jpg', 'assets/images/room-suite.jpg', 'assets/images/hero-heritage.jpg'],
    ARRAY['Wi-Fi', 'Restaurant', 'Parking', 'Fireplace', 'Mountain View', 'Room Heating'],
    '2:00 PM', '11:00 AM', true
  ),
  (
    '11111111-1111-4111-8111-111111111105',
    'The Banyan House',
    'Bengaluru',
    'Karnataka',
    '18 Lavelle Road, Shanthala Nagar, Bengaluru 560001',
    'A calm urban sanctuary tucked under century-old rain trees in central Bengaluru. Tailored for business and leisure travellers seeking bright minimalist rooms and specialty filter coffee.',
    4.5, 4.6,
    'assets/images/room-suite.jpg',
    ARRAY['assets/images/room-suite.jpg', 'assets/images/hero-heritage.jpg', 'assets/images/hotel-kochi.jpg'],
    ARRAY['Wi-Fi', 'Restaurant', 'Parking', 'Air Conditioning', 'Work Lounge', 'Fitness Studio'],
    '2:00 PM', '12:00 PM', false
  ),
  (
    '11111111-1111-4111-8111-111111111106',
    'Colaba Meridian Hotel',
    'Mumbai',
    'Maharashtra',
    '29 Arthur Bunder Road, Colaba, Mumbai 400005',
    'A refined heritage-district hotel steps from Mumbai art galleries and the Arabian Sea promenade, blending tall shuttered windows, quiet linen interiors, and attentive concierge care.',
    5.0, 4.7,
    'assets/images/hero-heritage.jpg',
    ARRAY['assets/images/hero-heritage.jpg', 'assets/images/room-suite.jpg', 'assets/images/hotel-jaipur.jpg'],
    ARRAY['Wi-Fi', 'Swimming Pool', 'Restaurant', 'Parking', 'Air Conditioning', 'Concierge'],
    '2:00 PM', '12:00 PM', true
  ),
  (
    '11111111-1111-4111-8111-111111111107',
    'Lodhi Terrace Suites',
    'Delhi',
    'Delhi',
    '62 Mehrauli Heritage Lane, New Delhi 110030',
    'Sun-filled contemporary suites overlooking tree-lined gardens in South Delhi. Offering serene courtyard dining, fast connectivity, and effortless access to monuments and markets.',
    4.0, 4.5,
    'assets/images/hotel-jaipur.jpg',
    ARRAY['assets/images/hotel-jaipur.jpg', 'assets/images/room-suite.jpg', 'assets/images/hero-heritage.jpg'],
    ARRAY['Wi-Fi', 'Restaurant', 'Parking', 'Air Conditioning', 'Garden Terrace'],
    '2:00 PM', '11:00 AM', false
  ),
  (
    '11111111-1111-4111-8111-111111111108',
    'Golconda Courtyard Inn',
    'Hyderabad',
    'Telangana',
    '88 Road No. 12, Banjara Hills, Hyderabad 500034',
    'A modern boutique residence rooted in Deccan craft, featuring spacious teak-panelled suites, quiet rooftop dining, and warm South Indian hospitality in the heart of Banjara Hills.',
    3.5, 4.4,
    'assets/images/hotel-kochi.jpg',
    ARRAY['assets/images/hotel-kochi.jpg', 'assets/images/room-suite.jpg', 'assets/images/hotel-goa.jpg'],
    ARRAY['Wi-Fi', 'Restaurant', 'Parking', 'Air Conditioning', 'Airport Shuttle'],
    '1:00 PM', '11:00 AM', false
  )
ON CONFLICT (id) DO NOTHING;

-- Sample Rooms
INSERT INTO public.rooms (id, hotel_id, room_name, price_per_night, max_guests, total_rooms, image_url, description)
VALUES
  ('22222222-2222-4222-8222-222222222101', '11111111-1111-4111-8111-111111111101', 'Sandstone Courtyard Room', 8500, 2, 5, 'assets/images/room-suite.jpg', 'Quiet ground-floor suite opening directly onto the marble reflecting courtyard with king linen bed.'),
  ('22222222-2222-4222-8222-222222222102', '11111111-1111-4111-8111-111111111101', 'Royal Jharokha Suite', 14200, 4, 3, 'assets/images/hotel-jaipur.jpg', 'Spacious upper-level haveli suite with carved balcony seating, soaking tub, and private dining nook.'),
  ('22222222-2222-4222-8222-222222222103', '11111111-1111-4111-8111-111111111102', 'Garden Veranda Room', 6400, 2, 6, 'assets/images/room-suite.jpg', 'Airy coastal room dressed in organic cotton with shaded veranda facing frangipani trees.'),
  ('22222222-2222-4222-8222-222222222104', '11111111-1111-4111-8111-111111111102', 'Poolside Heritage Villa', 11800, 4, 3, 'assets/images/hotel-goa.jpg', 'Private terrace villa steps from the lap pool with two queen beds and rain shower.'),
  ('22222222-2222-4222-8222-222222222105', '11111111-1111-4111-8111-111111111103', 'Backwater Teak Suite', 7200, 2, 4, 'assets/images/hotel-kochi.jpg', 'Timber-lined waterfront room featuring cane lounge chairs and uninterrupted lagoon views.'),
  ('22222222-2222-4222-8222-222222222106', '11111111-1111-4111-8111-111111111103', 'Family Lagoon Cottage', 10500, 4, 2, 'assets/images/room-suite.jpg', 'Generous two-room cottage ideal for families with private sit-out deck beside the water.'),
  ('22222222-2222-4222-8222-222222222107', '11111111-1111-4111-8111-111111111104', 'Cedar Valley Room', 4800, 2, 6, 'assets/images/room-suite.jpg', 'Cozy heated room with mountain-facing picture window and handcrafted wool throws.'),
  ('22222222-2222-4222-8222-222222222108', '11111111-1111-4111-8111-111111111104', 'Alpine Hearth Chalet', 8900, 4, 2, 'assets/images/hotel-manali.jpg', 'Duplex stone-and-timber chalet featuring a warm hearth, balcony, and snow-peak panoramas.'),
  ('22222222-2222-4222-8222-222222222109', '11111111-1111-4111-8111-111111111105', 'Canopy Studio King', 5200, 2, 8, 'assets/images/room-suite.jpg', 'Bright workspace-ready studio with high-speed Wi-Fi, teak desk, and rain-tree views.'),
  ('22222222-2222-4222-8222-222222222110', '11111111-1111-4111-8111-111111111105', 'Executive Garden Suite', 7800, 3, 4, 'assets/images/hero-heritage.jpg', 'Corner suite with separate sitting lounge, espresso bar, and private morning balcony.'),
  ('22222222-2222-4222-8222-222222222111', '11111111-1111-4111-8111-111111111106', 'Heritage Deluxe King', 9600, 2, 6, 'assets/images/room-suite.jpg', 'Soundproofed high-ceilinged room with louvered shutters and marble bath in South Mumbai.'),
  ('22222222-2222-4222-8222-222222222112', '11111111-1111-4111-8111-111111111106', 'Sea Breeze Terrace Suite', 16500, 3, 2, 'assets/images/hero-heritage.jpg', 'Signature suite with private courtyard terrace access, dining table, and late check-out.'),
  ('22222222-2222-4222-8222-222222222113', '11111111-1111-4111-8111-111111111107', 'Garden Classic Queen', 4200, 2, 7, 'assets/images/room-suite.jpg', 'Clean modern room overlooking the central lawn with quiet work desk and warm lighting.'),
  ('22222222-2222-4222-8222-222222222114', '11111111-1111-4111-8111-111111111107', 'Terrace Family Suite', 7400, 4, 3, 'assets/images/hotel-jaipur.jpg', 'Interconnected lounge and bedroom suite with shaded outdoor seating for small families.'),
  ('22222222-2222-4222-8222-222222222115', '11111111-1111-4111-8111-111111111108', 'Deccan Comfort Room', 3400, 2, 8, 'assets/images/room-suite.jpg', 'Simple, restful guest room with crisp cotton bedding, air conditioning, and fast Wi-Fi.'),
  ('22222222-2222-4222-8222-222222222116', '11111111-1111-4111-8111-111111111108', 'Banjara Courtyard Suite', 5800, 3, 3, 'assets/images/hotel-kochi.jpg', 'Spacious teak-trimmed suite with sitting alcove and complimentary South Indian breakfast.')
ON CONFLICT (id) DO NOTHING;

-- Sample Reviews (clearly marked is_sample = true)
INSERT INTO public.reviews (reviewer_name, hotel_id, rating, comment, is_sample)
VALUES
  ('Ananya Sharma (Sample Guest)', '11111111-1111-4111-8111-111111111101', 5, 'The morning light in the sandstone courtyard felt timeless. Impeccable hospitality and quiet rooms.', true),
  ('Rohan Kulkarni (Sample Guest)', '11111111-1111-4111-8111-111111111102', 5, 'Loved the lap pool and calm location away from crowded beaches. Would happily return.', true),
  ('Meera Nair (Sample Guest)', '11111111-1111-4111-8111-111111111103', 5, 'Waking up to the backwaters from the teak veranda was the highlight of our Kerala trip.', true),
  ('Kabir Verma (Sample Guest)', '11111111-1111-4111-8111-111111111104', 4, 'Cozy heated rooms and stunning dusk views over the pines. Friendly local staff.', true),
  ('Priya Deshmukh (Sample Guest)', '11111111-1111-4111-8111-111111111106', 5, 'An oasis in Colaba. Thoughtful linen rooms and effortless check-in experience.', true)
ON CONFLICT DO NOTHING;
