import { type IconName } from "~/lib/icons";

type FileTypes =
  | "image"
  | "video"
  | "audio"
  | "markdown"
  | "pdf"
  | "document"
  | "code"
  | "text"
  | "manga"
  | "executable";

/**
 * File extensions and their corresponding file types
 * Add more file extensions if needed
 */
const extensionsMap: Record<FileTypes, string[]> = {
  image: ["png", "jpg", "jpeg", "gif", "webp", "svg", "ico", "bmp", "avif"],
  video: ["mp4", "mkv", "webm"],
  audio: ["mp3", "wav", "ogg", "flac", "aac", "m4a", "opus"],
  markdown: ["md"],
  pdf: ["pdf"],
  document: ["doc", "docx", "xls", "xlsx", "ppt", "pptx"],
  executable: ["exe", "apk", "dmg", "msi", "deb", "rpm", "appimage"],
  code: [
    "html",
    "css",
    "js",
    "jsx",
    "ts",
    "tsx",
    "json",
    "xml",
    "yaml",
    "yml",
    "sh",
    "bash",
    "zsh",
    "fish",
    "py",
    "rb",
    "php",
    "java",
    "c",
    "cpp",
    "cs",
    "go",
    "rs",
    "swift",
    "kt",
    "dart",
    "sql",
    "graphql",
    "dockerfile",
    "makefile",
    "cmake",
    "gradle",
    "gitignore",
    "env",
    "ini",
    "toml",
    "conf",
    "cfg",
    "properties",
    "lock",
  ],
  text: ["txt"],
  manga: ["cbz"],
};

const extensionToType = new Map<string, FileTypes>();
for (const [type, exts] of Object.entries(extensionsMap) as [FileTypes, string[]][]) {
  for (const ext of exts) {
    extensionToType.set(ext, type);
  }
}

/**
 * Icon for each file type
 * Use icons from lucide
 * https://lucide.dev/icons/
 */
const iconMap: Record<FileTypes | "unknown", IconName> = {
  image: "Image",
  audio: "FileMusic",
  video: "Video",
  markdown: "FileType",
  pdf: "FileText",
  document: "FileSpreadsheet",
  code: "Code",
  executable: "AppWindow",
  text: "FileText",
  manga: "BookText",
  unknown: "File",
};

/**
 * Get file type based on file extension and mime type
 */
export function getFileType(fileExtension: string, mimeType: string): FileTypes | "unknown" {
  if (fileExtension === "ts") {
    return mimeType.includes("video") ? "video" : "code";
  }
  return extensionToType.get(fileExtension) ?? "unknown";
}

/**
 * Get icon for file preview based on file extension and mime type
 */
export function getPreviewIcon(fileExtension: string, mimeType: string): IconName {
  if (fileExtension === "ts") {
    return mimeType.includes("video") ? iconMap.video : iconMap.code;
  }
  const type = extensionToType.get(fileExtension);
  return type ? iconMap[type] : iconMap.unknown;
}
