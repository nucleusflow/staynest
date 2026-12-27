/**
 * STAYNEST — Authentication, Session & Shared Navigation Module
 * Handles Supabase Auth (when configured) and clearly labelled Demo Mode
 * sessions (before Supabase credentials are supplied).
 */

(function (window) {
  'use strict';

  const App = window.StaynestApp;
  const V = window.StaynestValidation;

  /** Compute a lightweight salted SHA-256 hash in Demo Mode so raw passwords are not saved. */
  async function hashDemoPassword(password, salt) {
    if (window.crypto && window.crypto.subtle) {
      const enc = new TextEncoder().encode(`${salt}:${password}`);
      const buf = await window.crypto.subtle.digest('SHA-256', enc);
      return Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
    return btoa(`${salt}:${password}`);
  }

  async function getCurrentUser() {
    if (App.isConfigured) {
      const { data: sessionData } = await App.client.auth.getSession();
      const authUser = sessionData?.session?.user;
      if (!authUser) return null;

      const { data: profile } = await App.client
        .from('profiles')
        .select('id, full_name, email, phone, role, created_at')
        .eq('id', authUser.id)
        .single();

      return (
        profile || {
          id: authUser.id,
          email: authUser.email,
          full_name: authUser.user_metadata?.full_name || authUser.email.split('@')[0],
          phone: authUser.user_metadata?.phone || '',
          role: 'user',
        }
      );
    }

    const session = App.readLS(App.DEMO_KEYS.session, null);
    if (!session || !session.id) return null;
    const users = App.readLS(App.DEMO_KEYS.users, []);
    return users.find((u) => u.id === session.id) || null;
  }

  async function signUp({ fullName, email, phone, password }) {
    if (!fullName || fullName.trim().length < 2) {
      throw new Error('Full name must be at least 2 characters.');
    }
    if (!V.isValidEmail(email)) {
      throw new Error('Please enter a valid email address.');
    }
    const pwCheck = V.validatePassword(password);
    if (!pwCheck.valid) throw new Error(pwCheck.message);
    if (phone && !V.isValidPhone(phone)) {
      throw new Error('Please enter a valid phone number.');
    }

    if (App.isConfigured) {
      const { data, error } = await App.client.auth.signUp({
        email: email.trim().toLowerCase(),
        password,
        options: {
          data: { full_name: fullName.trim(), phone: (phone || '').trim() },
          emailRedirectTo: window.location.origin + '/login.html',
        },
      });
      if (error) throw error;
      return data;
    }

    // Demo Mode signup
    const users = App.readLS(App.DEMO_KEYS.users, []);
    const normalized = email.trim().toLowerCase();
    if (users.some((u) => u.email.toLowerCase() === normalized)) {
      throw new Error('An account with this email already exists in Demo Mode.');
    }
    const salt = App.genId('salt');
    const passwordHash = await hashDemoPassword(password, salt);
    const newUser = {
      id: App.genId('usr'),
      full_name: fullName.trim(),
      email: normalized,
      phone: (phone || '').trim(),
      role: 'user',
      salt,
      password_hash: passwordHash,
      created_at: new Date().toISOString(),
    };
    users.push(newUser);
    App.writeLS(App.DEMO_KEYS.users, users);
    App.writeLS(App.DEMO_KEYS.session, { id: newUser.id });
    return { user: newUser };
  }

  async function signIn(email, password) {
    if (!V.isValidEmail(email)) {
      throw new Error('Please enter a valid email address.');
    }
    if (!password) {
      throw new Error('Password is required.');
    }

    if (App.isConfigured) {
      const { data, error } = await App.client.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });
      if (error) throw error;
      return data;
    }

    const users = App.readLS(App.DEMO_KEYS.users, []);
    const normalized = email.trim().toLowerCase();
    const user = users.find((u) => u.email.toLowerCase() === normalized);
    if (!user) {
      throw new Error('No account found with that email. Create an account or use a demo sign-in button below.');
    }

    // Built-in seeded academic demo accounts (disabled automatically when Supabase is configured)
    if (user.id === 'demo-guest-001' || user.id === 'demo-admin-001') {
      App.writeLS(App.DEMO_KEYS.session, { id: user.id });
      return { user };
    }

    const hash = await hashDemoPassword(password, user.salt || '');
    if (hash !== user.password_hash) {
      throw new Error('Incorrect password. Please try again.');
    }
    App.writeLS(App.DEMO_KEYS.session, { id: user.id });
    return { user };
  }

  async function demoQuickLogin(role) {
    if (App.isConfigured) {
      throw new Error('Demo quick-login is disabled when live Supabase is connected.');
    }
    const targetId = role === 'admin' ? 'demo-admin-001' : 'demo-guest-001';
    const users = App.readLS(App.DEMO_KEYS.users, []);
    const found = users.find((u) => u.id === targetId);
    if (!found) throw new Error('Demo account unavailable.');
    App.writeLS(App.DEMO_KEYS.session, { id: found.id });
    return found;
  }

  async function signOut() {
    if (App.isConfigured) {
      await App.client.auth.signOut();
    } else {
      localStorage.removeItem(App.DEMO_KEYS.session);
    }
    window.location.href = App.BASE + 'index.html';
  }

  async function updateProfile({ fullName, phone }) {
    const user = await getCurrentUser();
    if (!user) throw new Error('Please sign in first.');
    if (!fullName || fullName.trim().length < 2) {
      throw new Error('Full name must be at least 2 characters.');
    }
    if (phone && !V.isValidPhone(phone)) {
      throw new Error('Please enter a valid phone number.');
    }

    if (App.isConfigured) {
      const { data, error } = await App.client
        .from('profiles')
        .update({ full_name: fullName.trim(), phone: (phone || '').trim() })
        .eq('id', user.id)
        .select()
        .single();
      if (error) throw error;
      return data;
    }

    const users = App.readLS(App.DEMO_KEYS.users, []);
    const idx = users.findIndex((u) => u.id === user.id);
    if (idx === -1) throw new Error('Profile not found.');
    users[idx].full_name = fullName.trim();
    users[idx].phone = (phone || '').trim();
    App.writeLS(App.DEMO_KEYS.users, users);
    return users[idx];
  }

  /** Redirect unauthenticated visitors to login with a safe relative return path. */
  async function requireAuth() {
    const user = await getCurrentUser();
    if (!user) {
      const page = window.location.pathname.split('/').pop() || 'index.html';
      const returnTo = encodeURIComponent(page + window.location.search);
      window.location.href = `${App.BASE}login.html?next=${returnTo}`;
      return null;
    }
    return user;
  }

  /** Safely resolve post-login redirect target (same-origin relative path only). */
  function getSafeRedirect(fallback) {
    const params = new URLSearchParams(window.location.search);
    const next = params.get('next');
    if (next && /^[a-zA-Z0-9_\-\/]+\.html(\?[a-zA-Z0-9_\-=&%]+)?$/.test(next)) {
      return next;
    }
    return fallback || 'index.html';
  }

  /** Render Setup Mode banner + header auth actions + mobile drawer wiring. */
  async function initSiteChrome() {
    // 1. Setup Mode banner when Supabase isn't configured yet
    if (!App.isConfigured && !document.querySelector('.setup-banner')) {
      const banner = document.createElement('div');
      banner.className = 'setup-banner';
      banner.innerHTML =
        '<strong>Demo Mode:</strong> Running with local sample data. Connect your Supabase URL &amp; anon key in <code>js/supabase.js</code> for live cloud auth and PostgreSQL persistence.';
      document.body.prepend(banner);
    }

    // 2. Highlight active nav link
    const current = (window.location.pathname.split('/').pop() || 'index.html').toLowerCase();
    document.querySelectorAll('.main-nav .nav-link, .mobile-nav-drawer .nav-link').forEach((link) => {
      const href = (link.getAttribute('href') || '').split('#')[0].split('?')[0].toLowerCase();
      if (href && (href === current || (current === '' && href === 'index.html'))) {
        link.classList.add('active');
      }
    });

    // 3. Populate desktop & mobile auth slots
    const user = await getCurrentUser();
    const actionSlots = document.querySelectorAll('[data-auth-actions]');
    actionSlots.forEach((slot) => {
      if (user) {
        const firstName = V.escapeHTML((user.full_name || user.email).split(' ')[0]);
        const adminLink =
          user.role === 'admin'
            ? `<a href="${App.BASE}admin/dashboard.html">Admin Dashboard</a>`
            : '';
        slot.innerHTML = `
          <div class="account-menu">
            <button type="button" class="account-trigger" aria-expanded="false" aria-haspopup="menu">
              <span>${firstName}</span>
              <span aria-hidden="true">&#9662;</span>
            </button>
            <div class="account-dropdown" role="menu">
              <a href="${App.BASE}profile.html" role="menuitem">My Profile</a>
              <a href="${App.BASE}my-bookings.html" role="menuitem">My Bookings</a>
              ${adminLink}
              <div class="divider"></div>
              <button type="button" data-action="logout" role="menuitem">Sign Out</button>
            </div>
          </div>
        `;
      } else {
        slot.innerHTML = `
          <a href="${App.BASE}login.html" class="btn btn-ghost btn-sm">Login</a>
          <a href="${App.BASE}signup.html" class="btn btn-primary btn-sm">Sign Up</a>
        `;
      }
    });

    const mobileAuthSlot = document.querySelector('[data-mobile-auth]');
    if (mobileAuthSlot) {
      if (user) {
        const adminMobile =
          user.role === 'admin'
            ? `<a href="${App.BASE}admin/dashboard.html" class="btn btn-secondary btn-block">Admin Dashboard</a>`
            : '';
        mobileAuthSlot.innerHTML = `
          <a href="${App.BASE}profile.html" class="btn btn-secondary btn-block">My Profile</a>
          <a href="${App.BASE}my-bookings.html" class="btn btn-secondary btn-block">My Bookings</a>
          ${adminMobile}
          <button type="button" class="btn btn-dark btn-block" data-action="logout">Sign Out</button>
        `;
      } else {
        mobileAuthSlot.innerHTML = `
          <a href="${App.BASE}login.html" class="btn btn-secondary btn-block">Login</a>
          <a href="${App.BASE}signup.html" class="btn btn-primary btn-block">Sign Up</a>
        `;
      }
    }

    // Bind dropdowns & logout
    document.querySelectorAll('.account-trigger').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const menu = btn.nextElementSibling;
        const open = menu.classList.toggle('open');
        btn.setAttribute('aria-expanded', String(open));
      });
    });

    document.addEventListener('click', () => {
      document.querySelectorAll('.account-dropdown.open').forEach((m) => m.classList.remove('open'));
      document.querySelectorAll('.account-trigger').forEach((b) => b.setAttribute('aria-expanded', 'false'));
    });

    document.querySelectorAll('[data-action="logout"]').forEach((btn) => {
      btn.addEventListener('click', signOut);
    });

    // Mobile drawer toggle
    const menuBtn = document.querySelector('.mobile-menu-btn');
    const drawer = document.querySelector('.mobile-nav-drawer');
    if (menuBtn && drawer) {
      menuBtn.addEventListener('click', () => {
        const isOpen = drawer.classList.toggle('open');
        menuBtn.setAttribute('aria-expanded', String(isOpen));
      });
    }
  }

  /** Wire login.html form & demo buttons. */
  function initLoginPage() {
    const form = document.getElementById('loginForm');
    if (!form) return;

    const alertBox = document.getElementById('authAlert');
    const demoBox = document.getElementById('demoLoginBox');
    if (demoBox && App.isConfigured) {
      demoBox.hidden = true;
    }

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      V.clearFormErrors(form);
      alertBox.innerHTML = '';

      const email = form.email.value.trim();
      const password = form.password.value;
      const errors = {};
      if (!V.isValidEmail(email)) errors.email = 'Enter a valid email address.';
      if (!password) errors.password = 'Enter your password.';
      if (Object.keys(errors).length) {
        V.showFormErrors(form, errors);
        return;
      }

      const submitBtn = form.querySelector('button[type="submit"]');
      submitBtn.disabled = true;
      submitBtn.textContent = 'Signing in...';
      try {
        await signIn(email, password);
        window.location.href = getSafeRedirect('index.html');
      } catch (err) {
        alertBox.innerHTML = `<div class="alert alert-error">${V.escapeHTML(err.message)}</div>`;
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Sign In';
      }
    });

    document.querySelectorAll('[data-demo-login]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const role = btn.getAttribute('data-demo-login');
        try {
          await demoQuickLogin(role);
          if (role === 'admin') {
            window.location.href = 'admin/dashboard.html';
          } else {
            window.location.href = getSafeRedirect('index.html');
          }
        } catch (err) {
          alertBox.innerHTML = `<div class="alert alert-error">${V.escapeHTML(err.message)}</div>`;
        }
      });
    });
  }

  /** Wire signup.html form with full validation. */
  function initSignupPage() {
    const form = document.getElementById('signupForm');
    if (!form) return;

    const alertBox = document.getElementById('authAlert');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      V.clearFormErrors(form);
      alertBox.innerHTML = '';

      const fullName = form.fullName.value.trim();
      const email = form.email.value.trim();
      const phone = form.phone.value.trim();
      const password = form.password.value;
      const confirmPassword = form.confirmPassword.value;

      const errors = {};
      if (fullName.length < 2) errors.fullName = 'Please enter your full name.';
      if (!V.isValidEmail(email)) errors.email = 'Please enter a valid email address.';
      if (phone && !V.isValidPhone(phone)) errors.phone = 'Enter a valid phone number (7–15 digits).';
      const pw = V.validatePassword(password);
      if (!pw.valid) errors.password = pw.message;
      if (password !== confirmPassword) errors.confirmPassword = 'Passwords do not match.';

      if (Object.keys(errors).length) {
        V.showFormErrors(form, errors);
        return;
      }

      const submitBtn = form.querySelector('button[type="submit"]');
      submitBtn.disabled = true;
      submitBtn.textContent = 'Creating account...';
      try {
        await signUp({ fullName, email, phone, password });
        if (App.isConfigured) {
          alertBox.innerHTML =
            '<div class="alert alert-success">Account created. Please check your email to verify your address, then sign in.</div>';
          form.reset();
        } else {
          window.location.href = getSafeRedirect('index.html');
        }
      } catch (err) {
        alertBox.innerHTML = `<div class="alert alert-error">${V.escapeHTML(err.message)}</div>`;
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Create Account';
      }
    });
  }

  window.StaynestAuth = {
    getCurrentUser,
    signUp,
    signIn,
    signOut,
    demoQuickLogin,
    updateProfile,
    requireAuth,
    initSiteChrome,
    initLoginPage,
    initSignupPage,
  };

  document.addEventListener('DOMContentLoaded', () => {
    initSiteChrome();
    initLoginPage();
    initSignupPage();
  });
})(window);
