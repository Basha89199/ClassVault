const MAX_PROFILE_PICTURE_BYTES = 4096;
const SUPPORTED_TYPES = new Set(["image/jpeg", "image/jpg", "image/png"]);
const SUPPORTED_EXTENSIONS = new Set(["jpg", "jpeg", "png"]);
const JPEG_QUALITIES = [0.92, 0.84, 0.76, 0.68, 0.6, 0.52, 0.44, 0.36, 0.28, 0.2, 0.12];

export async function compressProfilePicture(file) {
  if (!(file instanceof File)) {
    throw new Error("Choose a JPG, JPEG, or PNG image.");
  }

  const extension = file.name.split(".").pop()?.toLowerCase();
  if (!SUPPORTED_TYPES.has(file.type.toLowerCase()) && !SUPPORTED_EXTENSIONS.has(extension)) {
    throw new Error("Choose a JPG, JPEG, or PNG image.");
  }

  let image;
  try {
    image = await decodeImage(file);
  } catch {
    throw new Error("This image could not be opened. Choose a valid JPG, JPEG, or PNG file.");
  }

  try {
    const longestSide = Math.min(512, Math.max(image.width, image.height));
    const dimensions = [longestSide];
    while (dimensions[dimensions.length - 1] > 24) {
      dimensions.push(Math.max(24, Math.floor(dimensions[dimensions.length - 1] * 0.82)));
    }

    for (const dimension of dimensions) {
      const scale = dimension / Math.max(image.width, image.height);
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));

      const context = canvas.getContext("2d");
      if (!context) {
        throw new Error("Image compression is unavailable in this browser.");
      }

      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);

      for (const quality of JPEG_QUALITIES) {
        const blob = await canvasToBlob(canvas, quality);
        if (blob.size <= MAX_PROFILE_PICTURE_BYTES) {
          const fileName = `${file.name.replace(/\.[^.]+$/, "") || "profile"}.jpg`;
          return new File([blob], fileName, {
            type: "image/jpeg",
            lastModified: Date.now()
          });
        }
      }
    }
  } finally {
    image.close?.();
  }

  throw new Error(
    "This image could not be compressed to 4 KB. Choose a simpler image and try again."
  );
}

async function decodeImage(file) {
  if (typeof createImageBitmap === "function") {
    return createImageBitmap(file);
  }

  return new Promise((resolve, reject) => {
    const image = new Image();
    const objectUrl = URL.createObjectURL(file);
    image.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Image decoding failed."));
    };
    image.src = objectUrl;
  });
}

function canvasToBlob(canvas, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error("Image compression failed."));
        }
      },
      "image/jpeg",
      quality
    );
  });
}
