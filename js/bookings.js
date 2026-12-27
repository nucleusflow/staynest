/**
 * STAYNEST — Multi-Step Booking Flow & Confirmation Module
 */

(function (window) {
  'use strict';

  const App = window.StaynestApp;
  const V = window.StaynestValidation;

  async function initBookingPage() {
    const form = document.getElementById('bookingForm');
    if (!form) return;

    const alertBox = document.getElementById('bookingAlert');
    const summaryEl = document.getElementById('bookingSummary');
    const hotelSelect = document.getElementById('hotelId');
    const roomSelect = document.getElementById('roomId');
    const checkInInput = document.getElementById('checkIn');
    const checkOutInput = document.getElementById('checkOut');
    const guestsInput = document.getElementById('guests');
    const guestNameInput = document.getElementById('guestName');
    const guestEmailInput = document.getElementById('guestEmail');
    const guestPhoneInput = document.getElementById('guestPhone');
    const requestsInput = document.getElementById('specialRequests');
    const reviewStepPanel = document.getElementById('reviewConfirmStep');
    const detailsStepPanel = document.getElementById('detailsStep');
    const toReviewBtn = document.getElementById('toReviewBtn');
    const backToDetailsBtn = document.getElementById('backToDetailsBtn');
    const stepIndicators = document.querySelectorAll('.booking-step');
    const availHint = document.getElementById('availabilityHint');

    // Require authentication to book
    const user = await window.StaynestAuth.requireAuth();
    if (!user) return;

    // Pre-fill guest details from profile
    guestNameInput.value = user.full_name || '';
    guestEmailInput.value = user.email || '';
    guestPhoneInput.value = user.phone || '';

    const params = new URLSearchParams(window.location.search);
    const today = V.getTodayISO();
    checkInInput.min = today;
    checkInInput.value = params.get('checkIn') || V.addDaysISO(2);
    checkOutInput.min = V.addDaysISO(1);
    checkOutInput.value = params.get('checkOut') || V.addDaysISO(4);
    guestsInput.value = params.get('guests') || '2';

    let hotels = [];
    let roomsCache = [];
    try {
      hotels = await App.DB.listHotels();
    } catch (err) {
      alertBox.innerHTML = `<div class="alert alert-error">Failed to load hotels: ${V.escapeHTML(err.message)}</div>`;
      return;
    }

    hotelSelect.innerHTML =
      '<option value="">Select a hotel...</option>' +
      hotels
        .map(
          (h) =>
            `<option value="${V.escapeHTML(h.id)}">${V.escapeHTML(h.name)} — ${V.escapeHTML(h.city)}</option>`
        )
        .join('');

    const initialHotelId = params.get('hotelId') || (hotels[0] ? hotels[0].id : '');
    if (initialHotelId) hotelSelect.value = initialHotelId;

    async function loadRoomsForSelectedHotel(preferredRoomId) {
      const hId = hotelSelect.value;
      roomSelect.innerHTML = '<option value="">Loading rooms...</option>';
      roomsCache = [];
      if (!hId) {
        roomSelect.innerHTML = '<option value="">Select a hotel first</option>';
        updateSummary();
        return;
      }
      try {
        const res = await App.DB.getHotelById(hId);
        roomsCache = res?.rooms || [];
        if (!roomsCache.length) {
          roomSelect.innerHTML = '<option value="">No rooms available for this hotel</option>';
          updateSummary();
          return;
        }
        roomSelect.innerHTML = roomsCache
          .map(
            (r) =>
              `<option value="${V.escapeHTML(r.id)}">${V.escapeHTML(r.room_name)} — ${V.formatINR(r.price_per_night)}/night (max ${Number(r.max_guests)} guests)</option>`
          )
          .join('');
        if (preferredRoomId && roomsCache.some((r) => r.id === preferredRoomId)) {
          roomSelect.value = preferredRoomId;
        }
        updateSummary();
      } catch (err) {
        alertBox.innerHTML = `<div class="alert alert-error">${V.escapeHTML(err.message)}</div>`;
      }
    }

    function getSelectedHotel() {
      return hotels.find((h) => h.id === hotelSelect.value) || null;
    }

    function getSelectedRoom() {
      return roomsCache.find((r) => r.id === roomSelect.value) || null;
    }

    async function updateSummary() {
      const hotel = getSelectedHotel();
      const room = getSelectedRoom();
      const checkIn = checkInInput.value;
      const checkOut = checkOutInput.value;
      const guests = Number(guestsInput.value) || 0;

      if (!hotel || !room) {
        summaryEl.innerHTML = '<p style="color: var(--ink-muted);">Select a hotel and room type to see pricing.</p>';
        if (availHint) availHint.textContent = '';
        return;
      }

      const { nights, total } = V.calculateBookingTotal(room.price_per_night, checkIn, checkOut);
      let availText = '';
      if (nights > 0) {
        try {
          const avail = await App.DB.getRoomAvailability(room.id, checkIn, checkOut);
          availText =
            avail > 0
              ? `${avail} of ${room.total_rooms} rooms available for these dates.`
              : 'Sold out for these dates. Please choose different dates.';
          if (availHint) {
            availHint.textContent = availText;
            availHint.style.color = avail > 0 ? 'var(--status-confirmed-ink)' : 'var(--status-cancelled-ink)';
          }
        } catch {
          if (availHint) availHint.textContent = '';
        }
      }

      summaryEl.innerHTML = `
        <div style="margin-bottom: 16px;">
          <h3 style="font-size: 1.2rem; margin-bottom: 4px;">${V.escapeHTML(hotel.name)}</h3>
          <div class="muted-meta">${V.escapeHTML(hotel.city)} &middot; ${V.escapeHTML(room.room_name)}</div>
        </div>
        <div class="summary-row">
          <span>Check-in</span>
          <strong>${V.escapeHTML(V.formatDisplayDate(checkIn))}</strong>
        </div>
        <div class="summary-row">
          <span>Check-out</span>
          <strong>${V.escapeHTML(V.formatDisplayDate(checkOut))}</strong>
        </div>
        <div class="summary-row">
          <span>Guests</span>
          <strong>${guests > 0 ? `${guests} guest${guests > 1 ? 's' : ''}` : '—'} (max ${Number(room.max_guests)})</strong>
        </div>
        <div class="summary-row">
          <span>Nightly rate</span>
          <strong class="mono">${V.formatINR(room.price_per_night)}</strong>
        </div>
        <div class="summary-row">
          <span>Stay duration</span>
          <strong class="tabular">${nights > 0 ? `${nights} night${nights > 1 ? 's' : ''}` : 'Invalid dates'}</strong>
        </div>
        <div class="summary-total">
          <span>Total Amount</span>
          <span class="mono">${nights > 0 ? V.formatINR(total) : '₹0'}</span>
        </div>
        <p style="margin-top: 12px; font-size: 0.8rem; color: var(--ink-muted);">
          Academic project simulation: no real payment card or gateway is used.
        </p>
      `;
    }

    function setStep(stepNum) {
      stepIndicators.forEach((el, idx) => {
        el.classList.remove('active', 'done');
        if (idx + 1 < stepNum) el.classList.add('done');
        if (idx + 1 === stepNum) el.classList.add('active');
      });
      if (stepNum === 1) {
        detailsStepPanel.hidden = false;
        reviewStepPanel.hidden = true;
      } else {
        detailsStepPanel.hidden = true;
        reviewStepPanel.hidden = false;
      }
    }

    function collectPayload() {
      return {
        hotelId: hotelSelect.value,
        roomId: roomSelect.value,
        checkIn: checkInInput.value,
        checkOut: checkOutInput.value,
        guests: Number(guestsInput.value),
        guestName: guestNameInput.value.trim(),
        guestEmail: guestEmailInput.value.trim(),
        guestPhone: guestPhoneInput.value.trim(),
        specialRequests: requestsInput.value.trim(),
      };
    }

    hotelSelect.addEventListener('change', () => loadRoomsForSelectedHotel(''));
    [roomSelect, checkInInput, checkOutInput, guestsInput].forEach((el) => {
      el.addEventListener('change', updateSummary);
    });
    guestsInput.addEventListener('input', updateSummary);

    // Move to Step 2 (Review & Confirm) after validating inputs
    if (toReviewBtn) {
      toReviewBtn.addEventListener('click', async () => {
        V.clearFormErrors(form);
        alertBox.innerHTML = '';
        const payload = collectPayload();
        const room = getSelectedRoom();
        const check = V.validateBookingForm(payload, room);
        if (!check.valid) {
          V.showFormErrors(form, check.errors);
          alertBox.innerHTML = '<div class="alert alert-error">Please review and fix the highlighted fields before continuing.</div>';
          return;
        }
        const avail = await App.DB.getRoomAvailability(room.id, payload.checkIn, payload.checkOut);
        if (avail <= 0) {
          alertBox.innerHTML = '<div class="alert alert-error">Selected room is sold out for these dates. Please choose another date range or room type.</div>';
          return;
        }

        const reviewDetails = document.getElementById('reviewDetails');
        const hotel = getSelectedHotel();
        const { nights, total } = V.calculateBookingTotal(room.price_per_night, payload.checkIn, payload.checkOut);
        reviewDetails.innerHTML = `
          <div class="summary-row"><span>Hotel</span><strong>${V.escapeHTML(hotel.name)}, ${V.escapeHTML(hotel.city)}</strong></div>
          <div class="summary-row"><span>Room</span><strong>${V.escapeHTML(room.room_name)}</strong></div>
          <div class="summary-row"><span>Dates</span><strong>${V.escapeHTML(V.formatDisplayDate(payload.checkIn))} &rarr; ${V.escapeHTML(V.formatDisplayDate(payload.checkOut))} (${nights} nights)</strong></div>
          <div class="summary-row"><span>Primary Guest</span><strong>${V.escapeHTML(payload.guestName)}</strong></div>
          <div class="summary-row"><span>Contact</span><strong>${V.escapeHTML(payload.guestEmail)} &middot; ${V.escapeHTML(payload.guestPhone)}</strong></div>
          <div class="summary-row"><span>Guests</span><strong>${Number(payload.guests)}</strong></div>
          <div class="summary-total"><span>Amount Due (Simulated)</span><span class="mono">${V.formatINR(total)}</span></div>
        `;
        setStep(2);
      });
    }

    if (backToDetailsBtn) {
      backToDetailsBtn.addEventListener('click', () => setStep(1));
    }

    // Final Booking Submission
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      alertBox.innerHTML = '';
      const payload = collectPayload();
      const room = getSelectedRoom();
      const check = V.validateBookingForm(payload, room);
      if (!check.valid) {
        setStep(1);
        V.showFormErrors(form, check.errors);
        return;
      }

      const submitBtn = document.getElementById('confirmBookingBtn');
      submitBtn.disabled = true;
      submitBtn.textContent = 'Confirming booking...';
      try {
        const booking = await App.DB.createBooking(payload);
        window.location.href = `booking-confirmation.html?ref=${encodeURIComponent(booking.booking_reference)}`;
      } catch (err) {
        alertBox.innerHTML = `<div class="alert alert-error">${V.escapeHTML(err.message)}</div>`;
        submitBtn.disabled = false;
        submitBtn.textContent = 'Confirm Booking (Simulated Payment)';
      }
    });

    await loadRoomsForSelectedHotel(params.get('roomId') || '');
    setStep(1);
  }

  /** Render booking-confirmation.html receipt. */
  async function initConfirmationPage() {
    const root = document.getElementById('confirmationRoot');
    if (!root) return;

    const user = await window.StaynestAuth.requireAuth();
    if (!user) return;

    const params = new URLSearchParams(window.location.search);
    const ref = params.get('ref');
    if (!ref) {
      root.innerHTML = `
        <div class="empty-state">
          <h3>No booking reference found</h3>
          <p>View your confirmed reservations inside My Bookings.</p>
          <a href="my-bookings.html" class="btn btn-primary">Go to My Bookings</a>
        </div>`;
      return;
    }

    try {
      const booking = await App.DB.getBookingByRef(ref, user.id);
      if (!booking) {
        root.innerHTML = `
          <div class="empty-state">
            <h3>Booking not found</h3>
            <p>We could not find a reservation matching reference <span class="mono">${V.escapeHTML(ref)}</span> for your account.</p>
            <a href="my-bookings.html" class="btn btn-primary">View My Bookings</a>
          </div>`;
        return;
      }

      root.innerHTML = `
        <div class="confirmation-card">
          <div class="status-label status-confirmed" style="margin-bottom: 8px;">Reservation Confirmed</div>
          <h1>Thank you, ${V.escapeHTML(booking.guest_name.split(' ')[0])}.</h1>
          <p style="color: var(--ink-secondary); margin-top: 8px;">
            Your stay has been recorded with simulated payment confirmation. Keep your reference number handy for check-in.
          </p>
          <div class="confirmation-ref">${V.escapeHTML(booking.booking_reference)}</div>

          <div class="summary-row"><span>Hotel</span><strong>${V.escapeHTML(booking.hotels?.name || 'Hotel')} (${V.escapeHTML(booking.hotels?.city || '')})</strong></div>
          <div class="summary-row"><span>Room Type</span><strong>${V.escapeHTML(booking.rooms?.room_name || 'Room')}</strong></div>
          <div class="summary-row"><span>Check-in</span><strong>${V.escapeHTML(V.formatDisplayDate(booking.check_in))}</strong></div>
          <div class="summary-row"><span>Check-out</span><strong>${V.escapeHTML(V.formatDisplayDate(booking.check_out))}</strong></div>
          <div class="summary-row"><span>Duration</span><strong>${Number(booking.nights)} night${Number(booking.nights) > 1 ? 's' : ''}</strong></div>
          <div class="summary-row"><span>Guests</span><strong>${Number(booking.guests)}</strong></div>
          <div class="summary-row"><span>Payment Status</span><strong>${V.escapeHTML(booking.payment_status)}</strong></div>
          <div class="summary-total" style="margin-bottom: 28px;"><span>Total Amount</span><span class="mono">${V.formatINR(booking.total_price)}</span></div>

          <div style="display: flex; flex-wrap: wrap; gap: 12px;">
            <a href="my-bookings.html" class="btn btn-primary">View My Bookings</a>
            <button type="button" class="btn btn-secondary" onclick="window.print()">Print Receipt</button>
            <a href="hotels.html" class="btn btn-ghost">Explore More Stays</a>
          </div>
        </div>
      `;
    } catch (err) {
      root.innerHTML = `<div class="alert alert-error">${V.escapeHTML(err.message)}</div>`;
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    initBookingPage();
    initConfirmationPage();
  });
})(window);
