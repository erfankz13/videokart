export function attachTheme(button: HTMLButtonElement) {
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  let choice: string | null = null;
  try {
    choice = localStorage.getItem('videokart.theme');
  } catch {
    // Theme controls also work with storage disabled.
  }
  function apply() {
    const dark = choice === 'dark' || (choice !== 'light' && media.matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    const label = dark ? 'تغییر به پوستهٔ روشن' : 'تغییر به پوستهٔ تیره';
    button.title = label;
    button.setAttribute('aria-label', label);
  }
  function toggle() {
    choice =
      document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    apply();
    try {
      localStorage.setItem('videokart.theme', choice);
    } catch {
      // Keep the in-memory choice.
    }
  }
  apply();
  media.addEventListener('change', apply);
  button.addEventListener('click', toggle);
  return () => {
    media.removeEventListener('change', apply);
    button.removeEventListener('click', toggle);
  };
}
