/**
 * STAYNEST — Homepage, Hotel Search/Listing & Hotel Details Module
 */

(function (window) {
  'use strict';

  const App = window.StaynestApp;
  const V = window.StaynestValidation;

  /** Render a single clean, consistent hotel card (zero static pills). */
  function renderHotelCard(hotel, queryParams) {
    const imgSrc = V.sanitizeUrl(App.assetUrl(hotel.main_image));
    const detailUrl = `hotel-details.html?id=${encodeURIComponent(hotel.id)}${queryParams ? '&' + queryParams : ''}`;
    const price = hotel.min_price > 0 ? V.formatINR(hotel.min_price) : 'View rates';

    return `
      <article class="hotel-card">
        <a href="${detailUrl}" class="hotel-media" aria-label="View details for ${V.escapeHTML(hotel.name)}">
          <img src="${V.escapeHTML(imgSrc)}" alt="${V.escapeHTML(hotel.name)} in ${V.escapeHTML(hotel.city)}" loading="lazy" />
        </a>
        <div class="hotel-body">
          <div class="muted-meta hotel-location">
            <span>${V.escapeHTML(hotel.city)}${hotel.state ? ', ' + V.escapeHTML(hotel.state) : ''}</span>
            <span class="meta-dot" aria-hidden="true">&middot;</span>
            <span>${Number(hotel.star_rating)} Star</span>
            <span class="meta-dot" aria-hidden="true">&middot;</span>
            <span>${Number(hotel.guest_rating || 4.5).toFixed(1)} Guest Rating</span>
          </div>
          <h3 class="hotel-title">
            <a href="${detailUrl}">${V.escapeHTML(hotel.name)}</a>
          </h3>
          <p class="hotel-desc">${V.escapeHTML(hotel.description)}</p>
          <div class="hotel-footer">
            <div class="hotel-price">
              <strong class="tabular">${V.escapeHTML(price)}</strong>
              <span>per night (before taxes)</span>
            </div>
            <a href="${detailUrl}" class="btn btn-secondary btn-sm">View Stay</a>
          </div>
        </div>
      </article>
    `;
  }

  /** Build query string from search params. */
  function buildSearchQS(obj) {
    const params = new URLSearchParams();
    Object.entries(obj).forEach(([k, v]) => {
      if (v !== undefined && v !== null && String(v).trim() !== '') {
        params.set(k, String(v).trim());
      }
    });
    return params.toString();
  }

  /** Initialize Homepage hero search bar & popular hotels grid. */
  async function initHomePage() {
    const popularGrid = document.getElementById('popularHotelsGrid');
    const searchForm = document.getElementById('heroSearchForm');

    if (searchForm) {
      const checkInInput = searchForm.querySelector('#searchCheckIn');
      const checkOutInput = searchForm.querySelector('#searchCheckOut');
      const today = V.getTodayISO();
      const defaultIn = V.addDaysISO(2);
      const defaultOut = V.addDaysISO(4);

      if (checkInInput) {
        checkInInput.min = today;
        checkInInput.value = defaultIn;
      }
      if (checkOutInput) {
        checkOutInput.min = V.addDaysISO(1);
        checkOutInput.value = defaultOut;
      }
      if (checkInInput && checkOutInput) {
        checkInInput.addEventListener('change', () => {
          if (checkOutInput.value <= checkInInput.value) {
            checkOutInput.value = V.addDaysISO(1, checkInInput.value);
          }
          checkOutInput.min = V.addDaysISO(1, checkInInput.value);
        });
      }

      searchForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const errBox = document.getElementById('heroSearchError');
        if (errBox) errBox.textContent = '';

        const city = searchForm.city.value.trim();
        const checkIn = searchForm.checkIn.value;
        const checkOut = searchForm.checkOut.value;
        const guests = searchForm.guests.value;

        const dateCheck = V.validateDates(checkIn, checkOut);
        if (!dateCheck.valid) {
          const msg = dateCheck.errors.checkIn || dateCheck.errors.checkOut;
          if (errBox) errBox.textContent = msg;
          return;
        }
        const qs = buildSearchQS({ city, checkIn, checkOut, guests });
        window.location.href = `hotels.html?${qs}`;
      });
    }

    if (popularGrid) {
      try {
        const hotels = await App.DB.listHotels();
        const featured = hotels.filter((h) => h.is_featured).slice(0, 3);
        const list = featured.length ? featured : hotels.slice(0, 3);
        popularGrid.innerHTML = list.map((h) => renderHotelCard(h, '')).join('');
      } catch (err) {
        popularGrid.innerHTML = `<div class="alert alert-error">Could not load hotels: ${V.escapeHTML(err.message)}</div>`;
      }
    }
  }

  /** Initialize Hotel Listing page with city search, price, star filters & sorting. */
  async function initHotelsListingPage() {
    const grid = document.getElementById('hotelsResultsGrid');
    if (!grid) return;

    const countEl = document.getElementById('resultsCount');
    const filterForm = document.getElementById('hotelFilterForm');
    const sortSelect = document.getElementById('sortBy');
    const cityInput = document.getElementById('filterCity');
    const maxPriceInput = document.getElementById('filterMaxPrice');
    const minStarsSelect = document.getElementById('filterStars');
    const checkInInput = document.getElementById('filterCheckIn');
    const checkOutInput = document.getElementById('filterCheckOut');
    const guestsSelect = document.getElementById('filterGuests');
    const resetBtn = document.getElementById('resetFiltersBtn');

    // Hydrate from URL params
    const params = new URLSearchParams(window.location.search);
    if (cityInput && params.get('city')) cityInput.value = params.get('city');
    if (maxPriceInput && params.get('maxPrice')) maxPriceInput.value = params.get('maxPrice');
    if (minStarsSelect && params.get('stars')) minStarsSelect.value = params.get('stars');
    if (guestsSelect && params.get('guests')) guestsSelect.value = params.get('guests');
    if (checkInInput) {
      checkInInput.min = V.getTodayISO();
      checkInInput.value = params.get('checkIn') || V.addDaysISO(2);
    }
    if (checkOutInput) {
      checkOutInput.min = V.addDaysISO(1);
      checkOutInput.value = params.get('checkOut') || V.addDaysISO(4);
    }

    let allHotels = [];
    try {
      allHotels = await App.DB.listHotels();
    } catch (err) {
      grid.innerHTML = `<div class="alert alert-error">Failed to load hotels: ${V.escapeHTML(err.message)}</div>`;
      return;
    }

    function applyFilters() {
      const q = (cityInput?.value || '').trim().toLowerCase();
      const maxPrice = Number(maxPriceInput?.value || 0);
      const minStars = Number(minStarsSelect?.value || 0);
      const sort = sortSelect?.value || 'featured';
      const checkIn = checkInInput?.value || '';
      const checkOut = checkOutInput?.value || '';
      const guests = guestsSelect?.value || '2';

      let filtered = allHotels.filter((h) => {
        if (q) {
          const hay = `${h.name} ${h.city} ${h.state || ''} ${h.address}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        if (maxPrice > 0 && h.min_price > maxPrice) return false;
        if (minStars > 0 && Number(h.star_rating) < minStars) return false;
        return true;
      });

      if (sort === 'price_asc') {
        filtered.sort((a, b) => (a.min_price || 0) - (b.min_price || 0));
      } else if (sort === 'price_desc') {
        filtered.sort((a, b) => (b.min_price || 0) - (a.min_price || 0));
      } else if (sort === 'rating_desc') {
        filtered.sort((a, b) => Number(b.guest_rating || 0) - Number(a.guest_rating || 0));
      } else {
        filtered.sort((a, b) => (b.is_featured ? 1 : 0) - (a.is_featured ? 1 : 0));
      }

      if (countEl) {
        const label = filtered.length === 1 ? 'stay' : 'stays';
        countEl.textContent = `${filtered.length} ${label} found${q ? ` matching "${cityInput.value.trim()}"` : ''}`;
      }

      if (filtered.length === 0) {
        grid.innerHTML = `
          <div class="empty-state" style="grid-column: 1 / -1;">
            <h3>No hotels match those filters</h3>
            <p>Try expanding your price range, clearing the destination search, or choosing another star category.</p>
            <button type="button" class="btn btn-secondary" id="emptyResetBtn">Clear all filters</button>
          </div>
        `;
        const emptyBtn = document.getElementById('emptyResetBtn');
        if (emptyBtn) emptyBtn.addEventListener('click', resetAll);
        return;
      }

      const qs = buildSearchQS({ checkIn, checkOut, guests });
      grid.innerHTML = filtered.map((h) => renderHotelCard(h, qs)).join('');
    }

    function resetAll() {
      if (cityInput) cityInput.value = '';
      if (maxPriceInput) maxPriceInput.value = '';
      if (minStarsSelect) minStarsSelect.value = '0';
      if (sortSelect) sortSelect.value = 'featured';
      applyFilters();
    }

    if (filterForm) {
      filterForm.addEventListener('submit', (e) => {
        e.preventDefault();
        applyFilters();
      });
    }
    [cityInput, maxPriceInput, minStarsSelect, sortSelect, checkInInput, checkOutInput, guestsSelect].forEach((el) => {
      if (!el) return;
      el.addEventListener(el.tagName === 'INPUT' ? 'input' : 'change', applyFilters);
    });
    if (resetBtn) resetBtn.addEventListener('click', resetAll);

    applyFilters();
  }

  /** Initialize Hotel Details page with gallery, rooms, amenities & reviews. */
  async function initHotelDetailsPage() {
    const container = document.getElementById('hotelDetailsRoot');
    if (!container) return;

    const params = new URLSearchParams(window.location.search);
    const id = params.get('id');
    const checkIn = params.get('checkIn') || V.addDaysISO(2);
    const checkOut = params.get('checkOut') || V.addDaysISO(4);
    const guests = params.get('guests') || '2';

    if (!id) {
      container.innerHTML = `
        <div class="empty-state" style="margin: 48px 0;">
          <h3>Hotel not selected</h3>
          <p>Browse our curated Indian stays to pick a hotel and view rooms.</p>
          <a href="hotels.html" class="btn btn-primary">Explore Hotels</a>
        </div>`;
      return;
    }

    let payload;
    try {
      payload = await App.DB.getHotelById(id);
    } catch (err) {
      container.innerHTML = `<div class="alert alert-error" style="margin:32px 0;">Unable to load hotel: ${V.escapeHTML(err.message)}</div>`;
      return;
    }

    if (!payload || !payload.hotel) {
      container.innerHTML = `
        <div class="empty-state" style="margin: 48px 0;">
          <h3>Hotel not found</h3>
          <p>This property may have been removed or the link is incorrect.</p>
          <a href="hotels.html" class="btn btn-primary">Back to Hotels</a>
        </div>`;
      return;
    }

    const { hotel, rooms, reviews } = payload;
    document.title = `${hotel.name} — STAYNEST`;

    const gallery = Array.isArray(hotel.gallery_images) && hotel.gallery_images.length
      ? hotel.gallery_images
      : [hotel.main_image, 'assets/images/room-suite.jpg', 'assets/images/hero-heritage.jpg'];

    const mainImg = V.sanitizeUrl(App.assetUrl(gallery[0]));
    const side1 = V.sanitizeUrl(App.assetUrl(gallery[1] || gallery[0]));
    const side2 = V.sanitizeUrl(App.assetUrl(gallery[2] || gallery[0]));
    const minPrice = rooms.length ? Math.min(...rooms.map((r) => Number(r.price_per_night))) : 0;

    // Fetch live availability per room
    const roomAvailability = {};
    for (const r of rooms) {
      try {
        roomAvailability[r.id] = await App.DB.getRoomAvailability(r.id, checkIn, checkOut);
      } catch {
        roomAvailability[r.id] = r.total_rooms;
      }
    }

    const roomsMarkup = rooms.length
      ? rooms
          .map((room) => {
            const avail = roomAvailability[room.id] ?? room.total_rooms;
            const bookUrl = `booking.html?${buildSearchQS({
              hotelId: hotel.id,
              roomId: room.id,
              checkIn,
              checkOut,
              guests: Math.min(Number(guests) || 2, Number(room.max_guests)),
            })}`;
            return `
              <div class="room-card">
                <div class="room-media">
                  <img src="${V.escapeHTML(V.sanitizeUrl(App.assetUrl(room.image_url || hotel.main_image)))}" alt="${V.escapeHTML(room.room_name)}" loading="lazy" />
                </div>
                <div class="room-info">
                  <div>
                    <h3>${V.escapeHTML(room.room_name)}</h3>
                    <div class="muted-meta" style="margin-bottom: 8px;">
                      <span>Up to ${Number(room.max_guests)} guests</span>
                      <span class="meta-dot" aria-hidden="true">&middot;</span>
                      <span>${avail > 0 ? `${avail} room${avail > 1 ? 's' : ''} available` : 'Sold out for selected dates'}</span>
                    </div>
                    <p>${V.escapeHTML(room.description)}</p>
                  </div>
                  <div class="room-action-row">
                    <div class="hotel-price">
                      <strong class="tabular">${V.formatINR(room.price_per_night)}</strong>
                      <span>per night</span>
                    </div>
                    ${
                      avail > 0
                        ? `<a href="${bookUrl}" class="btn btn-primary btn-sm">Book Now</a>`
                        : `<button type="button" class="btn btn-secondary btn-sm" disabled>Unavailable</button>`
                    }
                  </div>
                </div>
              </div>
            `;
          })
          .join('')
      : `<div class="empty-state"><h3>No room types listed</h3><p>Check back soon or contact the property directly.</p></div>`;

    const amenitiesMarkup = (hotel.amenities || [])
      .map((a) => `<li>${V.escapeHTML(a)}</li>`)
      .join('');

    const reviewsMarkup = reviews.length
      ? reviews
          .map(
            (rev) => `
            <div class="review-item">
              <div class="review-header">
                <strong>${V.escapeHTML(rev.reviewer_name || 'Guest')}</strong>
                <span class="muted-meta">${Number(rev.rating)} / 5 stars</span>
              </div>
              <p>${V.escapeHTML(rev.comment)}</p>
            </div>
          `
          )
          .join('')
      : `<p style="color: var(--ink-muted);">No guest reviews yet. Be the first to share your experience.</p>`;

    container.innerHTML = `
      <nav class="breadcrumb" aria-label="Breadcrumb">
        <a href="index.html">Home</a>
        <span aria-hidden="true">/</span>
        <a href="hotels.html">Hotels</a>
        <span aria-hidden="true">/</span>
        <a href="hotels.html?city=${encodeURIComponent(hotel.city)}">${V.escapeHTML(hotel.city)}</a>
        <span aria-hidden="true">/</span>
        <span>${V.escapeHTML(hotel.name)}</span>
      </nav>

      <div class="details-header">
        <div>
          <h1>${V.escapeHTML(hotel.name)}</h1>
          <div class="muted-meta">
            <span>${V.escapeHTML(hotel.address)}</span>
            <span class="meta-dot" aria-hidden="true">&middot;</span>
            <span>${Number(hotel.star_rating)} Star Hotel</span>
            <span class="meta-dot" aria-hidden="true">&middot;</span>
            <span>${Number(hotel.guest_rating || 4.5).toFixed(1)} Guest Rating</span>
          </div>
        </div>
        <a href="#availableRooms" class="btn btn-primary">Select a Room</a>
      </div>

      <div class="gallery-grid">
        <div class="gallery-main">
          <img id="mainGalleryImg" src="${V.escapeHTML(mainImg)}" alt="${V.escapeHTML(hotel.name)}" />
        </div>
        <div class="gallery-side">
          <button type="button" class="gallery-thumb" data-gallery-src="${V.escapeHTML(side1)}" aria-label="View secondary photo 1">
            <img src="${V.escapeHTML(side1)}" alt="${V.escapeHTML(hotel.name)} view 2" />
          </button>
          <button type="button" class="gallery-thumb" data-gallery-src="${V.escapeHTML(side2)}" aria-label="View secondary photo 2">
            <img src="${V.escapeHTML(side2)}" alt="${V.escapeHTML(hotel.name)} view 3" />
          </button>
        </div>
      </div>

      <div class="details-layout">
        <div>
          <section class="details-block">
            <h2>About this stay</h2>
            <p>${V.escapeHTML(hotel.description)}</p>
          </section>

          <section class="details-block">
            <h2>Amenities</h2>
            <ul class="amenities-list">${amenitiesMarkup}</ul>
          </section>

          <section class="details-block" id="availableRooms">
            <h2>Available rooms</h2>
            <p style="margin-bottom: 18px; color: var(--ink-muted); font-size: 0.9rem;">
              Showing availability for ${V.escapeHTML(V.formatDisplayDate(checkIn))} to ${V.escapeHTML(V.formatDisplayDate(checkOut))}.
            </p>
            <div class="rooms-list">${roomsMarkup}</div>
          </section>

          <section class="details-block">
            <h2>Guest reviews (sample &amp; verified)</h2>
            <div id="reviewsContainer">${reviewsMarkup}</div>
            <form id="reviewForm" style="margin-top: 24px; padding-top: 20px; border-top: 1px solid var(--border);">
              <h3 style="font-size: 1.15rem; margin-bottom: 12px;">Write a review</h3>
              <div id="reviewAlert"></div>
              <div class="form-group" style="max-width: 180px;">
                <label for="reviewRating">Rating</label>
                <select id="reviewRating" name="rating" class="form-control">
                  <option value="5">5 — Exceptional</option>
                  <option value="4">4 — Very Good</option>
                  <option value="3">3 — Good</option>
                  <option value="2">2 — Fair</option>
                  <option value="1">1 — Needs Work</option>
                </select>
              </div>
              <div class="form-group">
                <label for="reviewComment">Your experience</label>
                <textarea id="reviewComment" name="comment" class="form-control" placeholder="Share what you enjoyed about this property..."></textarea>
              </div>
              <button type="submit" class="btn btn-secondary btn-sm">Post Review</button>
            </form>
          </section>
        </div>

        <aside class="booking-sidebar-card">
          <h3>Plan your stay</h3>
          <p style="color: var(--ink-muted); font-size: 0.875rem; margin-bottom: 18px;">
            Starting from <strong class="mono" style="color: var(--ink-primary);">${minPrice ? V.formatINR(minPrice) : '—'}</strong> per night
          </p>
          <div class="policy-row">
            <span>Check-in</span>
            <strong>From ${V.escapeHTML(hotel.check_in_time || '2:00 PM')}</strong>
          </div>
          <div class="policy-row">
            <span>Check-out</span>
            <strong>Until ${V.escapeHTML(hotel.check_out_time || '11:00 AM')}</strong>
          </div>
          <div class="policy-row">
            <span>Cancellation</span>
            <strong>Free before check-in</strong>
          </div>
          <div class="policy-row" style="border-bottom: 0; margin-bottom: 16px;">
            <span>Payment</span>
            <strong>Simulated confirmation</strong>
          </div>
          <a href="#availableRooms" class="btn btn-primary btn-block">Choose a Room</a>
        </aside>
      </div>
    `;

    // Gallery switcher
    const mainImgEl = document.getElementById('mainGalleryImg');
    container.querySelectorAll('[data-gallery-src]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextSrc = btn.getAttribute('data-gallery-src');
        if (mainImgEl && nextSrc) mainImgEl.src = nextSrc;
      });
    });

    // Review form handler
    const reviewForm = document.getElementById('reviewForm');
    if (reviewForm) {
      reviewForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const alertEl = document.getElementById('reviewAlert');
        alertEl.innerHTML = '';

        const user = await window.StaynestAuth.getCurrentUser();
        if (!user) {
          alertEl.innerHTML = '<div class="alert alert-info">Please <a href="login.html" style="color:var(--accent);text-decoration:underline;">sign in</a> to post a review.</div>';
          return;
        }
        const comment = reviewForm.comment.value.trim();
        const rating = reviewForm.rating.value;
        if (comment.length < 5) {
          alertEl.innerHTML = '<div class="alert alert-error">Please write at least 5 characters.</div>';
          return;
        }
        try {
          const saved = await App.DB.addReview(hotel.id, rating, comment, user);
          const listEl = document.getElementById('reviewsContainer');
          const html = `
            <div class="review-item">
              <div class="review-header">
                <strong>${V.escapeHTML(saved.reviewer_name)}</strong>
                <span class="muted-meta">${Number(saved.rating)} / 5 stars</span>
              </div>
              <p>${V.escapeHTML(saved.comment)}</p>
            </div>
          `;
          listEl.insertAdjacentHTML('afterbegin', html);
          reviewForm.reset();
          alertEl.innerHTML = '<div class="alert alert-success">Thank you. Your review has been posted.</div>';
        } catch (err) {
          alertEl.innerHTML = `<div class="alert alert-error">${V.escapeHTML(err.message)}</div>`;
        }
      });
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    initHomePage();
    initHotelsListingPage();
    initHotelDetailsPage();
  });

  window.StaynestHotels = { renderHotelCard };
})(window);
