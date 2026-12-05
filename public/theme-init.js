(() => {
  const root = document.documentElement;
  let theme = window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";

  try {
    const savedTheme = window.localStorage.getItem("ratbv-theme");
    if (savedTheme === "dark" || savedTheme === "light") {
      theme = savedTheme;
    }
  } catch (error) {
    console.warn("Nu s-a putut citi tema salvată.", error);
  }

  root.classList.remove("light", "dark");
  root.classList.add(theme);
})();
