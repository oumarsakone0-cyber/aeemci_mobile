const cloudinaryConfig = {
  cloudName: "r-sidence-meubl-e",
  uploadPreset: "dsegjq9c",
  apiKey: "162815926914253",
  uploadUrl: "https://api.cloudinary.com/v1_1/dsegjq9c/image/upload",
}

export interface CloudinaryUploadResult {
  success: boolean
  url?: string
  publicId?: string
  error?: string
}

export const uploadToCloudinary = async (
  fileUri: string,
  fileNameOrType?: string,
  fileType?: "image" | "document" | "raw",
): Promise<string | null> => {
  try {
    // Déterminer le type de fichier
    let actualFileType: "image" | "document" = "image"
    let fileName = `file_${Date.now()}`

    // Si le deuxième argument est "raw" ou "document", c'est un document
    if (fileNameOrType === "raw" || fileNameOrType === "document" || fileType === "raw" || fileType === "document") {
      actualFileType = "document"
    }

    // Si un nom de fichier valide est fourni (pas "raw" ou "document")
    if (fileNameOrType && fileNameOrType !== "raw" && fileNameOrType !== "document" && fileNameOrType !== "image") {
      fileName = fileNameOrType
    }

    // Cloudinary raw uploads ne ajoutent pas automatiquement l'extension
    let uniqueFileName = `aeemci_chat_${actualFileType}_${Date.now()}_${fileName.replace(/\s+/g, "_")}`

    // S'assurer que les documents PDF ont l'extension .pdf
    if (actualFileType === "document" && !uniqueFileName.toLowerCase().endsWith(".pdf")) {
      uniqueFileName = `${uniqueFileName}.pdf`
    }

    const uploadFormData = new FormData()

    // Pour React Native, on doit formater le fichier correctement
    const file = {
      uri: fileUri,
      type: actualFileType === "image" ? "image/jpeg" : "application/pdf",
      name: uniqueFileName,
    } as any

    uploadFormData.append("file", file)
    uploadFormData.append("upload_preset", cloudinaryConfig.uploadPreset)
    uploadFormData.append("api_key", cloudinaryConfig.apiKey)
    uploadFormData.append("public_id", uniqueFileName)

    const uploadUrl =
      actualFileType === "document"
        ? "https://api.cloudinary.com/v1_1/r-sidence-meubl-e/raw/upload"
        : cloudinaryConfig.uploadUrl

    const response = await fetch(uploadUrl, {
      method: "POST",
      body: uploadFormData,
    })

    if (!response.ok) {
      const errorText = await response.text()
      console.error("Cloudinary upload error response:", errorText)
      throw new Error(`Upload failed: ${response.status}`)
    }

    const data = await response.json()

    if (data && data.secure_url) {
      return data.secure_url
    } else {
      throw new Error("Invalid Cloudinary response")
    }
  } catch (error) {
    console.error("Error uploading to Cloudinary:", error)
    return null
  }
}

export const uploadToCloudinaryWithDetails = async (
  fileUri: string,
  fileName: string,
  fileType: "image" | "document" = "image",
): Promise<CloudinaryUploadResult> => {
  try {
    const url = await uploadToCloudinary(fileUri, fileName, fileType)
    if (url) {
      return {
        success: true,
        url: url,
      }
    } else {
      return {
        success: false,
        error: "Erreur lors du téléchargement. Veuillez réessayer.",
      }
    }
  } catch (error) {
    console.error("Error uploading to Cloudinary:", error)
    return {
      success: false,
      error: "Erreur lors du téléchargement. Veuillez réessayer.",
    }
  }
}
