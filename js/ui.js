export function bindOverlayControls({ onModalChange, onConfirm }) {
  const panels = ["upgradePanel", "codexPanel", "settingsPanel", "challengePanel", "confirmModal", "offlinePanel", "pausePanel", "victoryPanel"];
  const close = () => {
    for (const id of panels) {
      const panel = document.getElementById(id);
      panel?.classList.remove("open");
      panel?.classList.add("hidden");
    }
    document.getElementById("drawerBackdrop")?.classList.remove("open");
    document.body.classList.remove("modal-open");
    onModalChange(false);
  };
  const open = (id) => {
    close();
    const panel = document.getElementById(id);
    panel?.classList.remove("hidden");
    panel?.classList.add("open");
    document.getElementById("drawerBackdrop")?.classList.add("open");
    document.body.classList.add("modal-open");
    onModalChange(true);
  };

  document.getElementById("upgradeButton").addEventListener("click", () => {
    if (document.getElementById("upgradePanel").classList.contains("open")) close();
    else open("upgradePanel");
  });
  document.getElementById("codexButton").addEventListener("click", () => {
    if (document.getElementById("codexPanel").classList.contains("open")) close();
    else open("codexPanel");
  });
  document.getElementById("settingsButton").addEventListener("click", () => {
    if (document.getElementById("settingsPanel").classList.contains("open")) close();
    else open("settingsPanel");
  });
  document.getElementById("challengeButton").addEventListener("click", () => {
    if (document.getElementById("challengePanel").classList.contains("open")) close();
    else open("challengePanel");
  });
  document.getElementById("closeUpgrades").addEventListener("click", close);
  document.getElementById("drawerBackdrop").addEventListener("click", close);
  document.querySelectorAll(".closeOverlay, .closeModal").forEach((button) => button.addEventListener("click", close));
  document.getElementById("resetSave").addEventListener("click", () => {
    document.getElementById("confirmTitle").textContent = "RÉINITIALISER L'EXPÉDITION ?";
    document.getElementById("confirmDescription").textContent = "Cette action effacera la progression, les crédits et les reliques enregistrés sur cet appareil.";
    open("confirmModal");
  });
  document.getElementById("confirmCancel").addEventListener("click", close);
  document.getElementById("confirmAccept").addEventListener("click", () => {
    onConfirm();
    close();
  });
  document.querySelectorAll(".tab-button").forEach((button) => {
    button.addEventListener("click", () => {
      const panel = button.closest(".ui-modal");
      if (!panel) return;
      panel.querySelectorAll(".tab-button").forEach((tab) => tab.classList.toggle("active", tab === button));
      panel.querySelectorAll(".tab-content").forEach((content) => content.classList.toggle("active", content.id === button.dataset.tab));
    });
  });
  document.addEventListener("pointerdown", (event) => {
    if (event.target.classList?.contains("ui-modal") && event.target.id !== "victoryPanel") close();
  });
  document.addEventListener("keydown", (event) => {
    if (event.code === "Escape" && document.body.classList.contains("modal-open")) close();
  });
  return { close, open };
}
