import { createElement, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';

function PageInteractions() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);

  useEffect(() => {
    const hamburgerButton = document.querySelector('#hamburger-menu');
    const searchButton = document.querySelector('#search-button');
    const cartButton = document.querySelector('#shopping-cart-button');
    const searchBox = document.querySelector('#search-box');

    const toggleMenu = (event) => {
      event.preventDefault();
      setMenuOpen((isOpen) => !isOpen);
    };
    const toggleSearch = (event) => {
      event.preventDefault();
      setSearchOpen((isOpen) => !isOpen);
      searchBox?.focus();
    };
    const toggleCart = (event) => {
      event.preventDefault();
      setCartOpen((isOpen) => !isOpen);
    };

    hamburgerButton?.addEventListener('click', toggleMenu);
    searchButton?.addEventListener('click', toggleSearch);
    cartButton?.addEventListener('click', toggleCart);

    const closeOnOutsideClick = (event) => {
      const target = event.target;
      const navbarNav = document.querySelector('.navbar-nav');
      const searchForm = document.querySelector('.search-form');
      const shoppingCart = document.querySelector('.shopping-cart');

      if (!hamburgerButton?.contains(target) && !navbarNav?.contains(target)) {
        setMenuOpen(false);
      }
      if (!searchButton?.contains(target) && !searchForm?.contains(target)) {
        setSearchOpen(false);
      }
      if (!cartButton?.contains(target) && !shoppingCart?.contains(target)) {
        setCartOpen(false);
      }
    };
    document.addEventListener('click', closeOnOutsideClick);

    const resetForms = () => {
      document.querySelectorAll('form').forEach((form) => form.reset());
    };
    window.addEventListener('beforeunload', resetForms);

    return () => {
      hamburgerButton?.removeEventListener('click', toggleMenu);
      searchButton?.removeEventListener('click', toggleSearch);
      cartButton?.removeEventListener('click', toggleCart);
      document.removeEventListener('click', closeOnOutsideClick);
      window.removeEventListener('beforeunload', resetForms);
    };
  }, []);

  useEffect(() => {
    const navbarNav = document.querySelector('.navbar-nav');
    navbarNav?.classList.toggle('right-0', menuOpen);
    navbarNav?.classList.toggle('right-[-100%]', !menuOpen);
  }, [menuOpen]);

  useEffect(() => {
    const searchForm = document.querySelector('.search-form');
    searchForm?.classList.toggle('scale-y-100', searchOpen);
    searchForm?.classList.toggle('scale-y-0', !searchOpen);
  }, [searchOpen]);

  useEffect(() => {
    const shoppingCart = document.querySelector('.shopping-cart');
    shoppingCart?.classList.toggle('right-0', cartOpen);
    shoppingCart?.classList.toggle('right-[-100%]', !cartOpen);
  }, [cartOpen]);

  useEffect(() => {
    const revealElements = document.querySelectorAll('.reveal');
    const revealObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('show');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.15 },
    );

    revealElements.forEach((element) => revealObserver.observe(element));
    return () => revealObserver.disconnect();
  }, []);

  return null;
}

const rootElement = document.querySelector('#react-interactions');
if (!rootElement) {
  throw new Error('React mount point #react-interactions was not found.');
}

createRoot(rootElement).render(createElement(PageInteractions));
