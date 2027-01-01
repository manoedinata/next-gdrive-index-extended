"use server";

import { type drive_v3 } from "googleapis";
import { type z } from "zod";
import { type ActionResponseSchema } from "~/types";

import { encryptionService, gdrive, getDecryptedDriveConfig, withServerCache } from "~/lib/utils.server";

import { Schema_File, Schema_File_Shortcut } from "~/types/schema";

import config from "config";

import { ValidatePaths } from "./paths";

const hiddenFilesFilter = config.apiConfig.hiddenFiles.map((item) => `not name = '${item}'`).join(" and ");

async function mapDriveFile(file: drive_v3.Schema$File): Promise<z.infer<typeof Schema_File>> {
  const [encryptedId, encryptedWebContentLink] = await Promise.all([
    encryptionService.encrypt(file.id!),
    file.webContentLink ? encryptionService.encrypt(file.webContentLink) : Promise.resolve(undefined),
  ]);

  return {
    encryptedId,
    encryptedWebContentLink,
    name: file.name!,
    mimeType: file.mimeType!,
    trashed: file.trashed ?? false,
    modifiedTime: new Date(file.modifiedTime!).toLocaleDateString(),
    fileExtension: file.fileExtension ?? undefined,
    size: file.size ? Number(file.size) : undefined,
    thumbnailLink: file.thumbnailLink ?? undefined,
    imageMediaMetadata: file.imageMediaMetadata
      ? {
          width: Number(file.imageMediaMetadata.width),
          height: Number(file.imageMediaMetadata.height),
          rotation: Number(file.imageMediaMetadata.rotation ?? 0),
        }
      : undefined,
    videoMediaMetadata: file.videoMediaMetadata
      ? {
          durationMillis: Number(file.videoMediaMetadata.durationMillis),
          height: Number(file.videoMediaMetadata.height),
          width: Number(file.videoMediaMetadata.width),
        }
      : undefined,
  };
}

/**
 * List files in a folder
 * @param {object} options
 * @param {string} options.id (optional) - Folder ID to fetch, default is root folder
 * @param {string} options.pageToken (optional) - Page token to fetch next page
 */
export async function ListFiles({ id, pageToken }: { id?: string; pageToken?: string } = {}): Promise<
  ActionResponseSchema<{
    files: z.infer<typeof Schema_File>[];
    nextPageToken?: string | null;
  }>
> {
  const { rootFolderId, sharedDriveId: decryptedSharedDrive } = await getDecryptedDriveConfig();
  const decryptedId = id ? await encryptionService.decrypt(id) : rootFolderId;

  return withServerCache(
    `list-files:${decryptedId}:${pageToken ?? ""}`,
    async () => {
      const filterQuery: string = [...config.apiConfig.defaultQuery, `'${decryptedId}' in parents`, hiddenFilesFilter].join(
        " and ",
      );

      const { data } = await gdrive.files.list({
        q: filterQuery,
        fields: `files(${config.apiConfig.defaultField}), nextPageToken`,
        orderBy: config.apiConfig.defaultOrder,
        pageSize: config.apiConfig.itemsPerPage,
        pageToken: pageToken,
        ...(decryptedSharedDrive && {
          supportsAllDrives: true,
          includeItemsFromAllDrives: true,
          driveId: decryptedSharedDrive,
          corpora: "drive",
        }),
      });
      if (!data.files?.length)
        return {
          success: true,
          message: "No files found",
          data: {
            files: [],
            nextPageToken: data.nextPageToken,
          },
        };

      const files = await Promise.all(data.files.map(mapDriveFile));

      const parsed = Schema_File.array().safeParse(files);
      if (!parsed.success)
        return {
          success: false,
          message: "Failed to parse files",
          error: parsed.error.message,
        };

      return {
        success: true,
        message: "Files found",
        data: {
          files: parsed.data,
          nextPageToken: data.nextPageToken,
        },
      };
    },
    60_000,
    (res) => res.success,
  );
}

/**
 * Get file details
 * @param id - File ID to fetch
 */
export async function GetFile(id: string): Promise<ActionResponseSchema<z.infer<typeof Schema_File> | null>> {
  const { rootFolderId } = await getDecryptedDriveConfig();
  const decryptedId = id ? await encryptionService.decrypt(id) : rootFolderId;

  return withServerCache(
    `get-file:${decryptedId}`,
    async () => {
      const { data } = await gdrive.files.get({
        fileId: decryptedId,
        fields: config.apiConfig.defaultField,
        supportsAllDrives: config.apiConfig.isTeamDrive,
      });
      if (!data.id)
        return {
          success: false,
          message: "File not found",
          error: "NotFound",
        };

      const file = await mapDriveFile(data);

      const parsed = Schema_File.safeParse(file);
      if (!parsed.success)
        return {
          success: false,
          message: "Failed to parse file",
          error: parsed.error.message,
        };

      return {
        success: true,
        message: "File found",
        data: parsed.data,
      };
    },
    60_000,
    (res) => res.success,
  );
}

/**
 * Get readme file inside a folder
 * @param id - Folder ID to fetch, default is root folder
 */
export async function GetReadme(id: string | null = null): Promise<
  ActionResponseSchema<{
    type: "markdown" | "txt";
    content: string;
  } | null>
> {
  const { rootFolderId, sharedDriveId: decryptedSharedDrive } = await getDecryptedDriveConfig();
  const decryptedId = id ? await encryptionService.decrypt(id) : rootFolderId;

  return withServerCache(
    `get-readme:${decryptedId}`,
    async () => {
      const filterQuery: string = [
        "trashed = false",
        "(not mimeType contains 'folder')",
        `name = '${config.apiConfig.specialFile.readme}'`,
        `'${decryptedId}' in parents`,
      ].join(" and ");

      const { data } = await gdrive.files.list({
        q: filterQuery,
        fields: "files(id, mimeType)",
        pageSize: 5,
        ...(decryptedSharedDrive && {
          supportsAllDrives: true,
          includeItemsFromAllDrives: true,
          driveId: decryptedSharedDrive,
          corpora: "drive",
        }),
      });

      if (!data.files?.length)
        return {
          success: true,
          message: "No README found",
          data: null,
        };

      let file;
      if (data.files.length === 1) {
        file = data.files[0];
      } else {
        file = data.files.find((f) => f.mimeType === "text/markdown");
        file ??= data.files.find((f) => f.mimeType === "application/vnd.google-apps.shortcut");
      }

      if (!file)
        return {
          success: true,
          message: "No README found",
          data: null,
        };

      switch (file.mimeType) {
        case "application/vnd.google-apps.shortcut": {
          const { data: shortcutData } = await gdrive.files.get({
            fileId: file.id!,
            alt: "media",
            supportsAllDrives: config.apiConfig.isTeamDrive,
          });
          const parsedData = Schema_File_Shortcut.safeParse(shortcutData);
          if (!parsedData.success)
            return {
              success: false,
              message: "Failed to parse shortcut data",
              error: parsedData.error.message,
            };

          if (
            !parsedData.data.shortcutDetails.targetId ||
            (parsedData.data.shortcutDetails.targetMimeType !== "text/markdown" &&
              parsedData.data.shortcutDetails.targetMimeType !== "text/plain")
          )
            return {
              success: true,
              message: "Shortcut target is not a markdown file or plain text",
              data: null,
            };

          const { data: shortcutContent } = await gdrive.files.get(
            {
              fileId: parsedData.data.shortcutDetails.targetId,
              alt: "media",
              supportsAllDrives: config.apiConfig.isTeamDrive,
            },
            {
              responseType: "text",
            },
          );

          return {
            success: true,
            message: "README found",
            data: {
              type: parsedData.data.shortcutDetails.targetMimeType === "text/markdown" ? "markdown" : "txt",
              content: shortcutContent as string,
            },
          };
        }
        case "text/markdown":
        case "text/plain": {
          const { data: content } = await gdrive.files.get(
            {
              fileId: file.id!,
              alt: "media",
              supportsAllDrives: config.apiConfig.isTeamDrive,
            },
            {
              responseType: "text",
            },
          );
          return {
            success: true,
            message: "README found",
            data: {
              type: file.mimeType === "text/markdown" ? "markdown" : "txt",
              content: content as string,
            },
          };
        }
        default:
          return {
            success: true,
            message: "No README found",
            data: null,
          };
      }
    },
    60_000,
    (res) => res.success,
  );
}

/**
 * Get banner file inside a folder
 * @param id - Folder ID to fetch, default is root folder
 */
export async function GetBanner(id: string | null = null): Promise<ActionResponseSchema<string | null>> {
  const { rootFolderId, sharedDriveId: decryptedSharedDrive } = await getDecryptedDriveConfig();
  const decryptedId = id ? await encryptionService.decrypt(id) : rootFolderId;

  return withServerCache(
    `get-banner:${decryptedId}`,
    async () => {
      const filterQuery: string = [
        ...config.apiConfig.defaultQuery,
        `name contains '${config.apiConfig.specialFile.banner}'`,
        `'${decryptedId}' in parents`,
      ].join(" and ");

      const { data } = await gdrive.files.list({
        q: filterQuery,
        fields: "files(id)",
        pageSize: 1,
        ...(decryptedSharedDrive && {
          supportsAllDrives: true,
          includeItemsFromAllDrives: true,
          driveId: decryptedSharedDrive,
          corpora: "drive",
        }),
      });
      if (!data.files?.length)
        return {
          success: true,
          message: "No banner found",
          data: null,
        };

      const encryptedId = await encryptionService.encrypt(data.files[0]?.id ?? "");
      return {
        success: true,
        message: "Banner found",
        data: encryptedId,
      };
    },
    60_000,
    (res) => res.success,
  );
}

/**
 * Get content of text file
 * @param id - File ID to fetch
 */
export async function GetContent(id: string): Promise<ActionResponseSchema<string>> {
  const decryptedId = await encryptionService.decrypt(id);

  return withServerCache(
    `get-content:${decryptedId}`,
    async () => {
      const { data, status, statusText } = await gdrive.files.get(
        {
          fileId: decryptedId,
          alt: "media",
          supportsAllDrives: config.apiConfig.isTeamDrive,
        },
        {
          responseType: "text",
        },
      );
      if (status !== 200)
        return {
          success: false,
          message: "Failed to fetch content",
          error: statusText,
        };

      return {
        success: true,
        message: "Content found",
        data: data as string,
      };
    },
    60_000,
    (res) => res.success,
  );
}

/**
 * Get siblings media files from the same parent folder
 * @param paths - Paths to check
 * @param parentFolderId - Optional already-validated encrypted parent folder ID
 */
export async function GetSiblingsMedia(
  paths: string[],
  parentFolderId?: string,
): Promise<ActionResponseSchema<z.infer<typeof Schema_File>[]>> {
  const { rootFolderId, sharedDriveId: decryptedSharedDrive } = await getDecryptedDriveConfig();

  let decryptedParentId: string;
  if (parentFolderId) {
    decryptedParentId = await encryptionService.decrypt(parentFolderId);
  } else {
    const pathIds = await ValidatePaths(paths);
    if (!pathIds.success)
      return {
        success: false,
        message: "Failed to validate paths",
        error: pathIds.error,
      };
    const folderPaths = pathIds.data.filter((item) => item.mimeType === "application/vnd.google-apps.folder");
    const parentId = folderPaths[folderPaths.length - 1]?.id;
    decryptedParentId = parentId ? await encryptionService.decrypt(parentId) : rootFolderId;
  }

  return withServerCache(
    `siblings-media:${decryptedParentId}`,
    async () => {
      const filterQuery: string = [
        ...config.apiConfig.defaultQuery,
        `'${decryptedParentId}' in parents`,
        hiddenFilesFilter,
        "(mimeType contains 'video' or mimeType contains 'audio')",
      ].join(" and ");

      const { data } = await gdrive.files.list({
        q: filterQuery,
        fields: `files(${config.apiConfig.defaultField})`,
        orderBy: config.apiConfig.defaultOrder,
        pageSize: 100,
        ...(decryptedSharedDrive && {
          supportsAllDrives: true,
          includeItemsFromAllDrives: true,
          driveId: decryptedSharedDrive,
          corpora: "drive",
        }),
      });
      if (!data.files?.length) return { success: true, message: "No siblings media found", data: [] };

      const files = await Promise.all(data.files.map(mapDriveFile));

      const parsed = Schema_File.array().safeParse(files);
      if (!parsed.success)
        return {
          success: false,
          message: "Failed to parse siblings media",
          error: parsed.error.message,
        };

      return {
        success: true,
        message: "Siblings media fetched",
        data: parsed.data,
      };
    },
    60_000,
    (res) => res.success,
  );
}
