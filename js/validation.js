/**
 * STAYNEST — Pure Validation, Pricing & Safe Formatting Utilities
 * Shared between browser pages (window.StaynestValidation) and unit tests.
 */

(function (root) {
  'use strict';

  /** Escape untrusted text before inserting into HTML templates (XSS protection). */
  function escapeHTML(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /** Allow only relative asset paths and http/https URLs for href/src attributes. */
  function sanitizeUrl(url, fallback) {
    const fb = fallback || 'assets/images/room-suite.jpg';
    if (!url || typeof url !== 'string') return fb;
    const trimmed = url.trim();
    if (!trimmed) return fb;
    if (/^(https?:\/\/|\/|assets\/|\.\.\/assets\/)/i.test(trimmed)) {
      return trimmed;
    }
    return fb;
  }

  /** Format a numeric amount in Indian Rupees (e.g. ₹8,500). */
  function formatINR(amount) {
    const num = Number(amount);
    if (!Number.isFinite(num)) return '₹0';
    return '₹' + Math.round(num).toLocaleString('en-IN');
  }

  /** Return today's date as local YYYY-MM-DD string. */
  function getTodayISO(refDate) {
    const d = refDate ? new Date(refDate) : new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  /** Return YYYY-MM-DD offset by N days from today (or refDate). */
  function addDaysISO(days, refDate) {
    const d = refDate ? new Date(refDate) : new Date();
    d.setDate(d.getDate() + Number(days));
    return getTodayISO(d);
  }

  /** Parse YYYY-MM-DD strictly as UTC midnight to avoid DST rounding bugs. */
  function parseISODate(dateStr) {
    if (!dateStr || typeof dateStr !== 'string') return null;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    if (
      dt.getUTCFullYear() !== y ||
      dt.getUTCMonth() !== m - 1 ||
      dt.getUTCDate() !== d
    ) {
      return null;
    }
    return dt;
  }

  /** Format YYYY-MM-DD as readable Indian date (e.g. 14 Jan 2027). */
  function formatDisplayDate(dateStr) {
    const dt = parseISODate(dateStr);
    if (!dt) return dateStr || '—';
    return dt.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    });
  }

  /** Calculate whole nights between check-in and check-out. */
  function nightsBetween(checkIn, checkOut) {
    const start = parseISODate(checkIn);
    const end = parseISODate(checkOut);
    if (!start || !end) return 0;
    const diffMs = end.getTime() - start.getTime();
    return Math.round(diffMs / 86400000);
  }

  /** Calculate total price given nightly rate and dates. */
  function calculateBookingTotal(pricePerNight, checkIn, checkOut) {
    const rate = Number(pricePerNight);
    const nights = nightsBetween(checkIn, checkOut);
    if (!Number.isFinite(rate) || rate <= 0 || nights <= 0) {
      return { nights: 0, total: 0 };
    }
    return { nights, total: Math.round(rate * nights * 100) / 100 };
  }

  /** True if two half-open date ranges [aStart, aEnd) and [bStart, bEnd) overlap. */
  function datesOverlap(aStart, aEnd, bStart, bEnd) {
    const s1 = parseISODate(aStart);
    const e1 = parseISODate(aEnd);
    const s2 = parseISODate(bStart);
    const e2 = parseISODate(bEnd);
    if (!s1 || !e1 || !s2 || !e2) return false;
    return s1.getTime() < e2.getTime() && e1.getTime() > s2.getTime();
  }

  /** Count remaining available rooms for a room record across active bookings. */
  function computeAvailableRooms(room, bookings, checkIn, checkOut) {
    if (!room) return 0;
    const total = Number(room.total_rooms) || 0;
    if (nightsBetween(checkIn, checkOut) <= 0) return total;
    const overlapping = (bookings || []).filter(
      (b) =>
        b.room_id === room.id &&
        b.booking_status !== 'Cancelled' &&
        datesOverlap(checkIn, checkOut, b.check_in, b.check_out)
    ).length;
    return Math.max(0, total - overlapping);
  }

  /** Validate email address format. */
  function isValidEmail(email) {
    if (!email || typeof email !== 'string') return false;
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
  }

  /** Validate phone number (7 to 15 digits allowing +, spaces, hyphens). */
  function isValidPhone(phone) {
    if (!phone || typeof phone !== 'string') return false;
    const cleaned = phone.trim();
    if (!/^[+]?[0-9\s\-]{7,18}$/.test(cleaned)) return false;
    const digits = cleaned.replace(/\D/g, '');
    return digits.length >= 7 && digits.length <= 15;
  }

  /** Validate password strength: min 8 chars, 1 letter, 1 number. */
  function validatePassword(password) {
    if (!password || typeof password !== 'string') {
      return { valid: false, message: 'Password is required.' };
    }
    if (password.length < 8) {
      return { valid: false, message: 'Password must be at least 8 characters long.' };
    }
    if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      return { valid: false, message: 'Password must include at least one letter and one number.' };
    }
    return { valid: true, message: '' };
  }

  /** Validate check-in and check-out dates. */
  function validateDates(checkIn, checkOut, todayISO) {
    const errors = {};
    const today = todayISO || getTodayISO();
    const start = parseISODate(checkIn);
    const end = parseISODate(checkOut);

    if (!start) {
      errors.checkIn = 'Please select a valid check-in date.';
    } else if (checkIn < today) {
      errors.checkIn = 'Check-in date cannot be in the past.';
    }

    if (!end) {
      errors.checkOut = 'Please select a valid check-out date.';
    } else if (start && checkOut <= checkIn) {
      errors.checkOut = 'Check-out date must be after the check-in date.';
    }

    return { valid: Object.keys(errors).length === 0, errors };
  }

  /** Validate guest count against room capacity. */
  function validateGuests(guests, maxGuests) {
    const count = Number(guests);
    const cap = Number(maxGuests) || 12;
    if (!Number.isInteger(count) || count < 1) {
      return { valid: false, message: 'Number of guests must be at least 1.' };
    }
    if (count > cap) {
      return {
        valid: false,
        message: `This room accommodates a maximum of ${cap} guest${cap > 1 ? 's' : ''}.`,
      };
    }
    return { valid: true, message: '' };
  }

  /** Validate complete booking submission payload. */
  function validateBookingForm(data, room, todayISO) {
    const errors = {};
    if (!data.hotelId) errors.hotel = 'Please select a hotel.';
    if (!data.roomId || !room) errors.room = 'Please select a room type.';

    const dateRes = validateDates(data.checkIn, data.checkOut, todayISO);
    Object.assign(errors, dateRes.errors);

    if (room) {
      const guestRes = validateGuests(data.guests, room.max_guests);
      if (!guestRes.valid) errors.guests = guestRes.message;
    }

    if (!data.guestName || data.guestName.trim().length < 2) {
      errors.guestName = 'Please enter the primary guest name (at least 2 characters).';
    }
    if (!isValidEmail(data.guestEmail)) {
      errors.guestEmail = 'Please enter a valid email address.';
    }
    if (!isValidPhone(data.guestPhone)) {
      errors.guestPhone = 'Please enter a valid contact phone number (7–15 digits).';
    }

    return { valid: Object.keys(errors).length === 0, errors };
  }

  /** Validate hotel create/edit form. */
  function validateHotelForm(data) {
    const errors = {};
    if (!data.name || data.name.trim().length < 2) {
      errors.name = 'Hotel name is required (at least 2 characters).';
    }
    if (!data.city || data.city.trim().length < 2) {
      errors.city = 'City / destination is required.';
    }
    if (!data.address || data.address.trim().length < 5) {
      errors.address = 'Please enter a complete street address.';
    }
    if (!data.description || data.description.trim().length < 15) {
      errors.description = 'Description must be at least 15 characters.';
    }
    const stars = Number(data.star_rating);
    if (!Number.isFinite(stars) || stars < 1 || stars > 5) {
      errors.star_rating = 'Star rating must be between 1 and 5.';
    }
    return { valid: Object.keys(errors).length === 0, errors };
  }

  /** Validate room create/edit form. */
  function validateRoomForm(data) {
    const errors = {};
    if (!data.hotel_id) errors.hotel_id = 'Please select a hotel.';
    if (!data.room_name || data.room_name.trim().length < 2) {
      errors.room_name = 'Room name is required.';
    }
    const price = Number(data.price_per_night);
    if (!Number.isFinite(price) || price <= 0) {
      errors.price_per_night = 'Price per night must be greater than ₹0.';
    }
    const guests = Number(data.max_guests);
    if (!Number.isInteger(guests) || guests < 1 || guests > 12) {
      errors.max_guests = 'Max guests must be a whole number between 1 and 12.';
    }
    const total = Number(data.total_rooms);
    if (!Number.isInteger(total) || total < 1 || total > 200) {
      errors.total_rooms = 'Total rooms must be a whole number between 1 and 200.';
    }
    return { valid: Object.keys(errors).length === 0, errors };
  }

  /** Clear & show inline validation error messages on a form element. */
  function showFormErrors(form, errors) {
    if (!form) return;
    form.querySelectorAll('.field-error').forEach((el) => el.remove());
    form.querySelectorAll('.is-invalid').forEach((el) => el.classList.remove('is-invalid'));

    for (const [field, message] of Object.entries(errors || {})) {
      const input = form.querySelector(`[name="${field}"], #${field}`);
      if (input) {
        input.classList.add('is-invalid');
        const msg = document.createElement('span');
        msg.className = 'field-error';
        msg.textContent = message;
        input.insertAdjacentElement('afterend', msg);
      }
    }
  }

  function clearFormErrors(form) {
    showFormErrors(form, {});
  }

  /** Generate a readable unique booking reference (e.g. SN-261227-A4F9C2). */
  function generateBookingRef(refDate) {
    const d = refDate ? new Date(refDate) : new Date();
    const yy = String(d.getFullYear()).slice(-2);
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let suffix = '';
    for (let i = 0; i < 6; i++) {
      suffix += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return `SN-${yy}${mm}${dd}-${suffix}`;
  }

  const api = {
    escapeHTML,
    sanitizeUrl,
    formatINR,
    getTodayISO,
    addDaysISO,
    parseISODate,
    formatDisplayDate,
    nightsBetween,
    calculateBookingTotal,
    datesOverlap,
    computeAvailableRooms,
    isValidEmail,
    isValidPhone,
    validatePassword,
    validateDates,
    validateGuests,
    validateBookingForm,
    validateHotelForm,
    validateRoomForm,
    showFormErrors,
    clearFormErrors,
    generateBookingRef,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  root.StaynestValidation = api;
})(typeof window !== 'undefined' ? window : globalThis);
