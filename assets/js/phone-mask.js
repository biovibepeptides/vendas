(() => {
  "use strict";
  const format = value => {
    const digits = String(value || "").replace(/\D/g, "").slice(0, 11);
    if (!digits) return "";
    if (digits.length <= 2) return "(" + digits;
    const ddd = digits.slice(0, 2);
    const number = digits.slice(2);
    if (number.length <= 4) return "(" + ddd + ") " + number;
    if (number.length <= 8) return "(" + ddd + ") " + number.slice(0, 4) + "-" + number.slice(4);
    return "(" + ddd + ") " + number.slice(0, 5) + "-" + number.slice(5);
  };
  const bind = input => {
    input.addEventListener("input", () => {
      const start = input.selectionStart;
      const before = input.value;
      input.value = format(before);
      const delta = input.value.length - before.length;
      try { input.setSelectionRange(Math.max(0, start + delta), Math.max(0, start + delta)); } catch (_) {}
    });
    if (input.value) input.value = format(input.value);
  };
  document.querySelectorAll("[data-phone-mask]").forEach(bind);
  window.BiovibePhoneMask = { format, digits: value => String(value || "").replace(/\D/g, "") };
})();