const mounts = {
  m1: mountMachine1,
  m2: mountMachine2,
  m3: mountMachine3,
  m6: (r) => mountCache(r, "m6"),
  m7: (r) => mountCache(r, "m7"),
  m8: (r) => mountCache(r, "m8"),
  m9: (r) => mountCache(r, "m9"),
};

document.querySelectorAll(".tab").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".panel").forEach((p) => p.classList.remove("active"));
    btn.classList.add("active");
    const id = btn.dataset.tab;
    document.getElementById("panel-" + id).classList.add("active");
  });
});

// Mount on first activation (lazy) but also mount m1 immediately
Object.keys(mounts).forEach((key) => {
  const el = document.getElementById("panel-" + key);
  if (el && !el.dataset.mounted) {
    mounts[key](el);
    el.dataset.mounted = "1";
  }
});