/**
 * STAYNEST — User Dashboard (My Bookings & Profile) Module
 */

(function (window) {
  'use strict';

  const App = window.StaynestApp;
  const V = window.StaynestValidation;

  function statusClass(status) {
    if (status === 'Confirmed') return 'status-confirmed';
    if (status === 'Pending') return 'status-pending';
    return 'status-cancelled';
  }

  /** Render My Bookings page with Upcoming / Past / Cancelled filter tabs. */
  async function initMyBookingsPage() {
    const listEl = document.getElementById('myBookingsList');
    if (!listEl) return;

    const alertEl = document.getElementById('bookingsAlert');
    const tabs = document.querySelectorAll('[data-booking-tab]');
    const user = await window.StaynestAuth.requireAuth();
    if (!user) return;

    let allBookings = [];
    let activeTab = 'all';

    async function load() {
      try {
        allBookings = await App.DB.listMyBookings(user.id);
        render();
      } catch (err) {
        listEl.innerHTML = `<div class="alert alert-error">Failed to load bookings: ${V.escapeHTML(err.message)}</div>`;
      }
    }

    function render() {
      const today = V.getTodayISO();
      let filtered = allBookings;
      if (activeTab === 'upcoming') {
        filtered = allBookings.filter((b) => b.booking_status !== 'Cancelled' && b.check_out >= today);
      } else if (activeTab === 'past') {
        filtered = allBookings.filter((b) => b.booking_status !== 'Cancelled' && b.check_out < today);
      } else if (activeTab === 'cancelled') {
        filtered = allBookings.filter((b) => b.booking_status === 'Cancelled');
      }

      if (!filtered.length) {
        listEl.innerHTML = `
          <div class="empty-state">
            <h3>No ${activeTab === 'all' ? '' : activeTab + ' '}bookings yet</h3>
            <p>Once you reserve a stay, your booking reference, dates, and status will appear here.</p>
            <a href="hotels.html" class="btn btn-primary">Explore Hotels</a>
          </div>
        `;
        return;
      }

      listEl.innerHTML = filtered
        .map((b) => {
          const canCancel = b.booking_status !== 'Cancelled' && b.check_out >= today;
          return `
            <article class="booking-record">
              <div>
                <div class="muted-meta" style="margin-bottom: 6px;">
                  <span class="mono" style="color: var(--ink-primary); font-weight: 500;">${V.escapeHTML(b.booking_reference)}</span>
                  <span class="meta-dot" aria-hidden="true">&middot;</span>
                  <span class="status-label ${statusClass(b.booking_status)}">${V.escapeHTML(b.booking_status)}</span>
                </div>
                <h3>${V.escapeHTML(b.hotels?.name || 'Hotel')}</h3>
                <div class="muted-meta">${V.escapeHTML(b.hotels?.city || '')} &middot; ${V.escapeHTML(b.rooms?.room_name || 'Room')}</div>
              </div>
              <div class="booking-record-meta">
                <div><span>Check-in</span><strong>${V.escapeHTML(V.formatDisplayDate(b.check_in))}</strong></div>
                <div><span>Check-out</span><strong>${V.escapeHTML(V.formatDisplayDate(b.check_out))}</strong></div>
                <div><span>Guests</span><strong>${Number(b.guests)} guest${Number(b.guests) > 1 ? 's' : ''}</strong></div>
                <div><span>Payment</span><strong>${V.escapeHTML(b.payment_status)}</strong></div>
              </div>
              <div class="booking-record-actions">
                <strong class="mono" style="font-size: 1.15rem; color: var(--ink-primary);">${V.formatINR(b.total_price)}</strong>
                <div style="display: flex; gap: 8px; flex-wrap: wrap;">
                  <a href="booking-confirmation.html?ref=${encodeURIComponent(b.booking_reference)}" class="btn btn-secondary btn-sm">Receipt</a>
                  ${
                    canCancel
                      ? `<button type="button" class="btn btn-danger btn-sm" data-cancel-id="${V.escapeHTML(b.id)}">Cancel</button>`
                      : ''
                  }
                </div>
              </div>
            </article>
          `;
        })
        .join('');

      listEl.querySelectorAll('[data-cancel-id]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const bookingId = btn.getAttribute('data-cancel-id');
          btn.disabled = true;
          btn.textContent = 'Cancelling...';
          alertEl.innerHTML = '';
          try {
            await App.DB.cancelBooking(bookingId);
            App.showToast('Booking cancelled successfully.');
            await load();
          } catch (err) {
            alertEl.innerHTML = `<div class="alert alert-error">${V.escapeHTML(err.message)}</div>`;
            btn.disabled = false;
            btn.textContent = 'Cancel';
          }
        });
      });
    }

    tabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        tabs.forEach((t) => t.classList.remove('active'));
        tab.classList.add('active');
        activeTab = tab.getAttribute('data-booking-tab');
        render();
      });
    });

    await load();
  }

  /** Render Profile page with account summary & editable profile details. */
  async function initProfilePage() {
    const form = document.getElementById('profileForm');
    if (!form) return;

    const user = await window.StaynestAuth.requireAuth();
    if (!user) return;

    const alertEl = document.getElementById('profileAlert');
    const summaryCounts = document.getElementById('profileStats');

    form.fullName.value = user.full_name || '';
    form.email.value = user.email || '';
    form.phone.value = user.phone || '';
    const roleEl = document.getElementById('profileRoleText');
    if (roleEl) roleEl.textContent = user.role === 'admin' ? 'Administrator' : 'Guest Member';

    try {
      const bookings = await App.DB.listMyBookings(user.id);
      const today = V.getTodayISO();
      const upcoming = bookings.filter((b) => b.booking_status !== 'Cancelled' && b.check_out >= today).length;
      const past = bookings.filter((b) => b.booking_status !== 'Cancelled' && b.check_out < today).length;
      const cancelled = bookings.filter((b) => b.booking_status === 'Cancelled').length;

      if (summaryCounts) {
        summaryCounts.innerHTML = `
          <div class="summary-row"><span>Upcoming Stays</span><strong class="mono">${upcoming}</strong></div>
          <div class="summary-row"><span>Past Stays</span><strong class="mono">${past}</strong></div>
          <div class="summary-row" style="border-bottom:0;"><span>Cancelled Bookings</span><strong class="mono">${cancelled}</strong></div>
        `;
      }
    } catch {
      // ignore stat load error
    }

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      V.clearFormErrors(form);
      alertEl.innerHTML = '';

      const fullName = form.fullName.value.trim();
      const phone = form.phone.value.trim();
      const errors = {};
      if (fullName.length < 2) errors.fullName = 'Please enter your full name.';
      if (phone && !V.isValidPhone(phone)) errors.phone = 'Enter a valid phone number (7–15 digits).';

      if (Object.keys(errors).length) {
        V.showFormErrors(form, errors);
        return;
      }

      const btn = form.querySelector('button[type="submit"]');
      btn.disabled = true;
      btn.textContent = 'Saving...';
      try {
        await window.StaynestAuth.updateProfile({ fullName, phone });
        alertEl.innerHTML = '<div class="alert alert-success">Profile updated successfully.</div>';
        App.showToast('Profile saved.');
      } catch (err) {
        alertEl.innerHTML = `<div class="alert alert-error">${V.escapeHTML(err.message)}</div>`;
      } finally {
        btn.disabled = false;
        btn.textContent = 'Save Changes';
      }
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    initMyBookingsPage();
    initProfilePage();
  });
})(window);
