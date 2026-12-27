/**
 * STAYNEST — Admin Dashboard Module
 * Role-protected management interface for hotels, rooms, bookings, and users.
 * Note: In live Supabase mode, all write operations are strictly enforced by
 * PostgreSQL Row Level Security (public.is_admin()) — never by frontend checks alone.
 */

(function (window) {
  'use strict';

  const App = window.StaynestApp;
  const V = window.StaynestValidation;

  /** Guard every admin page: show access denied screen if user is not admin. */
  async function requireAdmin() {
    const user = await window.StaynestAuth.getCurrentUser();
    const shell = document.getElementById('adminShell');
    const denied = document.getElementById('accessDeniedView');

    if (!user || user.role !== 'admin') {
      if (shell) shell.hidden = true;
      if (denied) {
        denied.hidden = false;
        const msg = denied.querySelector('#deniedMessage');
        if (msg) {
          msg.textContent = !user
            ? 'Please sign in with an administrator account to access the STAYNEST management console.'
            : 'Your account does not have administrator privileges. In live Supabase mode, role permissions are enforced by PostgreSQL Row Level Security policies.';
        }
        const demoBtn = denied.querySelector('#demoAdminSwitchBtn');
        if (demoBtn) {
          demoBtn.hidden = App.isConfigured;
          demoBtn.addEventListener('click', async () => {
            await window.StaynestAuth.demoQuickLogin('admin');
            window.location.reload();
          });
        }
      }
      return null;
    }

    if (shell) shell.hidden = false;
    if (denied) denied.hidden = true;

    const adminNameEl = document.getElementById('adminUserLabel');
    if (adminNameEl) adminNameEl.textContent = user.full_name || user.email;

    document.querySelectorAll('[data-admin-logout]').forEach((btn) => {
      btn.addEventListener('click', () => window.StaynestAuth.signOut());
    });

    return user;
  }

  function statusClass(status) {
    if (status === 'Confirmed') return 'status-confirmed';
    if (status === 'Pending') return 'status-pending';
    return 'status-cancelled';
  }

  /** admin/dashboard.html — KPIs, recent bookings & registered users */
  async function initAdminOverview() {
    const kpiGrid = document.getElementById('adminKpiGrid');
    if (!kpiGrid) return;

    const user = await requireAdmin();
    if (!user) return;

    try {
      const [hotels, rooms, bookings, profiles] = await Promise.all([
        App.DB.listHotels(),
        App.DB.listAllRooms(),
        App.DB.listAllBookings(),
        App.DB.listProfiles(),
      ]);

      const activeBookings = bookings.filter((b) => b.booking_status !== 'Cancelled');
      const totalRevenue = activeBookings.reduce((sum, b) => sum + Number(b.total_price || 0), 0);

      kpiGrid.innerHTML = `
        <div class="kpi-card"><div class="kpi-label">Total Hotels</div><div class="kpi-value">${hotels.length}</div></div>
        <div class="kpi-card"><div class="kpi-label">Room Categories</div><div class="kpi-value">${rooms.length}</div></div>
        <div class="kpi-card"><div class="kpi-label">Active Bookings</div><div class="kpi-value">${activeBookings.length}</div></div>
        <div class="kpi-card"><div class="kpi-label">Simulated Revenue</div><div class="kpi-value">${V.formatINR(totalRevenue)}</div></div>
      `;

      const recentBody = document.getElementById('recentBookingsBody');
      if (recentBody) {
        if (!bookings.length) {
          recentBody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--ink-muted);padding:28px;">No bookings recorded yet.</td></tr>';
        } else {
          recentBody.innerHTML = bookings
            .slice(0, 6)
            .map(
              (b) => `
              <tr>
                <td class="mono">${V.escapeHTML(b.booking_reference)}</td>
                <td>${V.escapeHTML(b.guest_name)}</td>
                <td>${V.escapeHTML(b.hotels?.name || '—')}</td>
                <td>${V.escapeHTML(V.formatDisplayDate(b.check_in))}</td>
                <td class="num">${V.formatINR(b.total_price)}</td>
                <td><span class="status-label ${statusClass(b.booking_status)}">${V.escapeHTML(b.booking_status)}</span></td>
              </tr>`
            )
            .join('');
        }
      }

      const usersBody = document.getElementById('registeredUsersBody');
      if (usersBody) {
        usersBody.innerHTML = profiles
          .map(
            (u) => `
            <tr>
              <td><strong style="color:var(--ink-primary);font-weight:500;">${V.escapeHTML(u.full_name)}</strong></td>
              <td>${V.escapeHTML(u.email)}</td>
              <td>${V.escapeHTML(u.phone || '—')}</td>
              <td>${u.role === 'admin' ? 'Admin' : 'User'}</td>
            </tr>`
          )
          .join('');
      }
    } catch (err) {
      kpiGrid.innerHTML = `<div class="alert alert-error" style="grid-column:1/-1;">${V.escapeHTML(err.message)}</div>`;
    }
  }

  /** admin/hotels.html — Hotel CRUD with modal & validation */
  async function initAdminHotels() {
    const tbody = document.getElementById('adminHotelsBody');
    if (!tbody) return;

    const user = await requireAdmin();
    if (!user) return;

    const modal = document.getElementById('hotelModal');
    const form = document.getElementById('hotelForm');
    const addBtn = document.getElementById('addHotelBtn');
    const closeBtns = document.querySelectorAll('[data-close-modal]');
    const alertBox = document.getElementById('adminAlert');
    const modalTitle = document.getElementById('hotelModalTitle');

    let hotels = [];

    async function loadHotels() {
      try {
        hotels = await App.DB.listHotels();
        tbody.innerHTML = hotels
          .map(
            (h) => `
            <tr>
              <td><strong style="color:var(--ink-primary);font-weight:500;">${V.escapeHTML(h.name)}</strong></td>
              <td>${V.escapeHTML(h.city)}${h.state ? ', ' + V.escapeHTML(h.state) : ''}</td>
              <td class="num">${Number(h.star_rating)}</td>
              <td class="num">${h.min_price ? V.formatINR(h.min_price) : '—'}</td>
              <td>
                <div class="table-actions">
                  <button type="button" class="btn btn-secondary btn-sm" data-edit-hotel="${V.escapeHTML(h.id)}">Edit</button>
                  <button type="button" class="btn btn-danger btn-sm" data-delete-hotel="${V.escapeHTML(h.id)}">Delete</button>
                </div>
              </td>
            </tr>`
          )
          .join('');

        tbody.querySelectorAll('[data-edit-hotel]').forEach((btn) => {
          btn.addEventListener('click', () => openEdit(btn.getAttribute('data-edit-hotel')));
        });
        tbody.querySelectorAll('[data-delete-hotel]').forEach((btn) => {
          btn.addEventListener('click', async () => {
            const id = btn.getAttribute('data-delete-hotel');
            btn.disabled = true;
            try {
              await App.DB.deleteHotel(id);
              App.showToast('Hotel removed.');
              await loadHotels();
            } catch (err) {
              alertBox.innerHTML = `<div class="alert alert-error">${V.escapeHTML(err.message)}</div>`;
              btn.disabled = false;
            }
          });
        });
      } catch (err) {
        alertBox.innerHTML = `<div class="alert alert-error">${V.escapeHTML(err.message)}</div>`;
      }
    }

    function openAdd() {
      V.clearFormErrors(form);
      form.reset();
      form.hotelId.value = '';
      form.main_image.value = 'assets/images/hotel-jaipur.jpg';
      modalTitle.textContent = 'Add New Hotel';
      modal.showModal();
    }

    function openEdit(id) {
      const h = hotels.find((item) => item.id === id);
      if (!h) return;
      V.clearFormErrors(form);
      form.hotelId.value = h.id;
      form.name.value = h.name;
      form.city.value = h.city;
      form.state.value = h.state || '';
      form.address.value = h.address;
      form.star_rating.value = h.star_rating;
      form.main_image.value = h.main_image;
      form.amenities.value = (h.amenities || []).join(', ');
      form.description.value = h.description;
      modalTitle.textContent = 'Edit Hotel';
      modal.showModal();
    }

    if (addBtn) addBtn.addEventListener('click', openAdd);
    closeBtns.forEach((b) => b.addEventListener('click', () => modal.close()));

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      V.clearFormErrors(form);
      const data = {
        name: form.name.value.trim(),
        city: form.city.value.trim(),
        state: form.state.value.trim(),
        address: form.address.value.trim(),
        star_rating: Number(form.star_rating.value),
        main_image: form.main_image.value.trim() || 'assets/images/hotel-jaipur.jpg',
        amenities: form.amenities.value
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        description: form.description.value.trim(),
      };
      const check = V.validateHotelForm(data);
      if (!check.valid) {
        V.showFormErrors(form, check.errors);
        return;
      }

      try {
        await App.DB.saveHotel(data, form.hotelId.value || null);
        modal.close();
        App.showToast(form.hotelId.value ? 'Hotel updated.' : 'Hotel added.');
        await loadHotels();
      } catch (err) {
        alertBox.innerHTML = `<div class="alert alert-error">${V.escapeHTML(err.message)}</div>`;
      }
    });

    await loadHotels();
  }

  /** admin/rooms.html — Room CRUD with pricing & inventory */
  async function initAdminRooms() {
    const tbody = document.getElementById('adminRoomsBody');
    if (!tbody) return;

    const user = await requireAdmin();
    if (!user) return;

    const modal = document.getElementById('roomModal');
    const form = document.getElementById('roomForm');
    const addBtn = document.getElementById('addRoomBtn');
    const closeBtns = document.querySelectorAll('[data-close-modal]');
    const alertBox = document.getElementById('adminAlert');
    const modalTitle = document.getElementById('roomModalTitle');
    const hotelSelect = document.getElementById('roomHotelSelect');

    let rooms = [];
    let hotels = [];

    async function loadData() {
      try {
        [hotels, rooms] = await Promise.all([App.DB.listHotels(), App.DB.listAllRooms()]);
        hotelSelect.innerHTML = hotels
          .map((h) => `<option value="${V.escapeHTML(h.id)}">${V.escapeHTML(h.name)} (${V.escapeHTML(h.city)})</option>`)
          .join('');

        tbody.innerHTML = rooms
          .map(
            (r) => `
            <tr>
              <td><strong style="color:var(--ink-primary);font-weight:500;">${V.escapeHTML(r.room_name)}</strong></td>
              <td>${V.escapeHTML(r.hotels?.name || '—')}</td>
              <td class="num">${V.formatINR(r.price_per_night)}</td>
              <td class="num">${Number(r.max_guests)}</td>
              <td class="num">${Number(r.total_rooms)}</td>
              <td>
                <div class="table-actions">
                  <button type="button" class="btn btn-secondary btn-sm" data-edit-room="${V.escapeHTML(r.id)}">Edit</button>
                  <button type="button" class="btn btn-danger btn-sm" data-delete-room="${V.escapeHTML(r.id)}">Delete</button>
                </div>
              </td>
            </tr>`
          )
          .join('');

        tbody.querySelectorAll('[data-edit-room]').forEach((btn) => {
          btn.addEventListener('click', () => openEdit(btn.getAttribute('data-edit-room')));
        });
        tbody.querySelectorAll('[data-delete-room]').forEach((btn) => {
          btn.addEventListener('click', async () => {
            const id = btn.getAttribute('data-delete-room');
            try {
              await App.DB.deleteRoom(id);
              App.showToast('Room removed.');
              await loadData();
            } catch (err) {
              alertBox.innerHTML = `<div class="alert alert-error">${V.escapeHTML(err.message)}</div>`;
            }
          });
        });
      } catch (err) {
        alertBox.innerHTML = `<div class="alert alert-error">${V.escapeHTML(err.message)}</div>`;
      }
    }

    function openAdd() {
      V.clearFormErrors(form);
      form.reset();
      form.roomId.value = '';
      form.image_url.value = 'assets/images/room-suite.jpg';
      modalTitle.textContent = 'Add Room Type';
      modal.showModal();
    }

    function openEdit(id) {
      const r = rooms.find((item) => item.id === id);
      if (!r) return;
      V.clearFormErrors(form);
      form.roomId.value = r.id;
      form.hotel_id.value = r.hotel_id;
      form.room_name.value = r.room_name;
      form.price_per_night.value = r.price_per_night;
      form.max_guests.value = r.max_guests;
      form.total_rooms.value = r.total_rooms;
      form.image_url.value = r.image_url || 'assets/images/room-suite.jpg';
      form.description.value = r.description || '';
      modalTitle.textContent = 'Edit Room Type';
      modal.showModal();
    }

    if (addBtn) addBtn.addEventListener('click', openAdd);
    closeBtns.forEach((b) => b.addEventListener('click', () => modal.close()));

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      V.clearFormErrors(form);
      const data = {
        hotel_id: form.hotel_id.value,
        room_name: form.room_name.value.trim(),
        price_per_night: Number(form.price_per_night.value),
        max_guests: Number(form.max_guests.value),
        total_rooms: Number(form.total_rooms.value),
        image_url: form.image_url.value.trim() || 'assets/images/room-suite.jpg',
        description: form.description.value.trim(),
      };
      const check = V.validateRoomForm(data);
      if (!check.valid) {
        V.showFormErrors(form, check.errors);
        return;
      }

      try {
        await App.DB.saveRoom(data, form.roomId.value || null);
        modal.close();
        App.showToast(form.roomId.value ? 'Room updated.' : 'Room added.');
        await loadData();
      } catch (err) {
        alertBox.innerHTML = `<div class="alert alert-error">${V.escapeHTML(err.message)}</div>`;
      }
    });

    await loadData();
  }

  /** admin/bookings.html — Manage all guest reservations & statuses */
  async function initAdminBookings() {
    const tbody = document.getElementById('adminBookingsBody');
    if (!tbody) return;

    const user = await requireAdmin();
    if (!user) return;

    const alertBox = document.getElementById('adminAlert');
    const filterSelect = document.getElementById('bookingStatusFilter');
    let bookings = [];

    async function loadBookings() {
      try {
        bookings = await App.DB.listAllBookings();
        render();
      } catch (err) {
        alertBox.innerHTML = `<div class="alert alert-error">${V.escapeHTML(err.message)}</div>`;
      }
    }

    function render() {
      const f = filterSelect?.value || 'all';
      const rows = f === 'all' ? bookings : bookings.filter((b) => b.booking_status === f);
      if (!rows.length) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;color:var(--ink-muted);padding:28px;">No bookings found for this filter.</td></tr>';
        return;
      }
      tbody.innerHTML = rows
        .map(
          (b) => `
          <tr>
            <td class="mono">${V.escapeHTML(b.booking_reference)}</td>
            <td>
              <strong style="color:var(--ink-primary);font-weight:500;">${V.escapeHTML(b.guest_name)}</strong>
              <div style="font-size:0.78rem;color:var(--ink-muted);">${V.escapeHTML(b.guest_email)}</div>
            </td>
            <td>
              ${V.escapeHTML(b.hotels?.name || '—')}
              <div style="font-size:0.78rem;color:var(--ink-muted);">${V.escapeHTML(b.rooms?.room_name || '')}</div>
            </td>
            <td>${V.escapeHTML(V.formatDisplayDate(b.check_in))} &ndash; ${V.escapeHTML(V.formatDisplayDate(b.check_out))}</td>
            <td class="num">${V.formatINR(b.total_price)}</td>
            <td><span class="status-label ${statusClass(b.booking_status)}">${V.escapeHTML(b.booking_status)}</span></td>
            <td>
              <select class="status-select" data-booking-status="${V.escapeHTML(b.id)}" aria-label="Change status for ${V.escapeHTML(b.booking_reference)}">
                <option value="Pending" ${b.booking_status === 'Pending' ? 'selected' : ''}>Pending</option>
                <option value="Confirmed" ${b.booking_status === 'Confirmed' ? 'selected' : ''}>Confirmed</option>
                <option value="Cancelled" ${b.booking_status === 'Cancelled' ? 'selected' : ''}>Cancelled</option>
              </select>
            </td>
          </tr>`
        )
        .join('');

      tbody.querySelectorAll('[data-booking-status]').forEach((sel) => {
        sel.addEventListener('change', async () => {
          const id = sel.getAttribute('data-booking-status');
          const next = sel.value;
          try {
            await App.DB.updateBookingStatus(id, next);
            App.showToast(`Booking status updated to ${next}.`);
            await loadBookings();
          } catch (err) {
            alertBox.innerHTML = `<div class="alert alert-error">${V.escapeHTML(err.message)}</div>`;
          }
        });
      });
    }

    if (filterSelect) filterSelect.addEventListener('change', render);
    await loadBookings();
  }

  document.addEventListener('DOMContentLoaded', () => {
    initAdminOverview();
    initAdminHotels();
    initAdminRooms();
    initAdminBookings();
  });
})(window);
