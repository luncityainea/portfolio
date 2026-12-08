/** Shared cover-image field: preview, URL entry and Storage upload. */
import { uploadImage } from "../api.js";

/**
 * Wire up a `[data-cover]` block.
 *
 * Expected markup:
 *   <div data-cover>
 *     <div data-cover-preview><img data-cover-img hidden><span data-cover-placeholder>…</span></div>
 *     <input type="file" data-cover-file>
 *     <input type="url" data-cover-url>
 *     <button data-cover-clear>
 *     <p data-cover-status></p>
 *     <div data-cover-progress hidden><span></span></div>
 *   </div>
 */
export function initCoverUpload(
  root,
  { folder = "covers", disabled = false } = {},
) {
  if (!root) {
    return {
      getUrl: () => "",
      setUrl: () => {},
      clear: () => {},
      setDisabled: () => {},
    };
  }

  const fileInput = root.querySelector("[data-cover-file]");
  const urlInput = root.querySelector("[data-cover-url]");
  const preview = root.querySelector("[data-cover-preview]");
  const image = root.querySelector("[data-cover-img]");
  const placeholder = root.querySelector("[data-cover-placeholder]");
  const clearButton = root.querySelector("[data-cover-clear]");
  const status = root.querySelector("[data-cover-status]");
  const progress = root.querySelector("[data-cover-progress]");
  const progressBar = progress?.querySelector("span");
  let uploading = false;

  const setStatus = (message, isError = false) => {
    if (!status) return;
    status.textContent = message || "";
    status.classList.toggle("is-error", Boolean(isError));
  };

  const updatePreview = (url) => {
    if (!preview) return;
    preview.classList.toggle("has-image", Boolean(url));
    if (image) {
      if (url) {
        image.src = url;
        image.hidden = false;
      } else {
        image.removeAttribute("src");
        image.hidden = true;
      }
    }
    if (placeholder) placeholder.hidden = Boolean(url);
  };

  const setUrl = (value) => {
    if (urlInput) urlInput.value = value || "";
    updatePreview(value || "");
  };

  const getUrl = () => (urlInput?.value || "").trim();

  const setDisabled = (value) => {
    if (fileInput) fileInput.disabled = value;
    if (clearButton) clearButton.disabled = value;
  };

  image?.addEventListener("load", () => {
    preview?.classList.remove("is-broken");
  });
  image?.addEventListener("error", () => {
    preview?.classList.add("is-broken");
  });

  urlInput?.addEventListener("input", () => {
    updatePreview(urlInput.value.trim());
    setStatus("");
  });

  clearButton?.addEventListener("click", () => {
    if (fileInput) fileInput.value = "";
    setUrl("");
    setStatus("");
    if (progress) progress.hidden = true;
  });

  fileInput?.addEventListener("change", async () => {
    const file = fileInput.files?.[0];
    if (!file || disabled || uploading) return;

    if (!file.type.startsWith("image/")) {
      setStatus("Choose an image file (PNG, JPG, WebP or SVG).", true);
      fileInput.value = "";
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setStatus("Images must be smaller than 8 MB.", true);
      fileInput.value = "";
      return;
    }

    uploading = true;
    setStatus("Uploading…");
    if (progress) {
      progress.hidden = false;
      if (progressBar) progressBar.style.width = "0%";
    }

    try {
      const url = await uploadImage(file, {
        folder,
        onProgress: (percent) => {
          if (progressBar) progressBar.style.width = `${percent}%`;
          setStatus(`Uploading… ${percent}%`);
        },
      });
      setUrl(url);
      setStatus("Cover uploaded.");
    } catch (error) {
      console.error("[media] Upload failed:", error);
      setStatus(error?.message || "Upload failed. Try again.", true);
    } finally {
      uploading = false;
      fileInput.value = "";
      if (progress) {
        window.setTimeout(() => {
          progress.hidden = true;
          if (progressBar) progressBar.style.width = "0%";
        }, 500);
      }
    }
  });

  setDisabled(disabled || false);

  return { getUrl, setUrl, clear: () => setUrl(""), setDisabled };
}

/** Set the src of every thumbnail, falling back to a neutral placeholder. */
export function guardThumbnails(scope = document) {
  scope.querySelectorAll("img[data-thumb]").forEach((img) => {
    img.addEventListener(
      "error",
      () => {
        if (img.dataset.fallback) return;
        img.dataset.fallback = "1";
        img.src = img.dataset.fallbackSrc || "/assets/projects/placeholder.svg";
      },
      { once: true },
    );
  });
}
