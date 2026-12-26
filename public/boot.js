if (window.purrAPI?.isElectron) {
  document.documentElement.classList.add('is-electron');
} else {
  document.documentElement.classList.add('is-web-browser');
}
