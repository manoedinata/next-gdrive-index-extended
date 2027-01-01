"use server";

import { type ActionResponseSchema } from "~/types";

import { encryptionService, gdrive, getDecryptedDriveConfig, withServerCache } from "~/lib/utils.server";

import config from "config";

/**
 * Get file paths from the root folder to the file.
 * @param {string} fileName - The file name.
 * @param {string} parentId - The parent ID of the file.
 * @returns {string} - The file path.
 */
export async function GetFilePaths(fileName: string, parentId?: string): Promise<ActionResponseSchema<string>> {
  return withServerCache(
    `file-paths:${fileName}:${parentId ?? ""}`,
    async () => {
      const { rootFolderId: decryptedRootId } = await getDecryptedDriveConfig();
      if (!decryptedRootId)
        return {
          success: false,
          message: "Failed to decrypt root folder ID",
          error: "Failed to decrypt root folder ID",
        };

      const paths: string[] = [fileName];
      let parentIdTemp = parentId;
      while (parentIdTemp) {
        if (parentIdTemp === decryptedRootId) break;

        const { data } = await gdrive.files.get({
          fileId: parentIdTemp,
          fields: "id,name,parents",
          supportsAllDrives: config.apiConfig.isTeamDrive,
        });
        if (!data.name) break;

        paths.unshift(data.name);
        parentIdTemp = data.parents?.[0];
      }

      return { success: true, message: "File paths retrieved", data: paths.join("/") };
    },
    60_000,
    (res) => res.success,
  );
}

type PathFetch = {
  index: number;
  path: string;
  data: {
    id: string;
    parents?: string;
    mimeType: string;
  }[];
};
/**
 * Validate paths and return the ID of each path.
 * @param paths - The paths to validate.
 * @returns {ActionResponseSchema<{ id: string; path: string; mimeType: string; }[]>} - The validated paths.
 */
export async function ValidatePaths(
  paths: string[],
): Promise<ActionResponseSchema<{ id: string; path: string; mimeType: string }[]>> {
  const cacheKey = `validate-paths:${paths.join("/")}`;

  return withServerCache(
    cacheKey,
    async () => {
      const { rootFolderId: decryptedRootId, sharedDriveId: decryptedSharedDrive } = await getDecryptedDriveConfig();

      const promises: Promise<PathFetch | null>[] = paths.map((path, index) =>
        gdrive.files
          .list({
            q: `name = '${decodeURIComponent(path)}' and trashed = false`,
            fields: "files(id, name, mimeType, parents)",
            ...(decryptedSharedDrive && {
              supportsAllDrives: true,
              includeItemsFromAllDrives: true,
              driveId: decryptedSharedDrive,
              corpora: "drive",
            }),
          })
          .then(({ data }) => {
            if (!data.files?.length) return null;

            return {
              index,
              path,
              data: data.files.map((file) => ({
                id: file.id!,
                parents: file.parents?.[0],
                mimeType: file.mimeType!,
              })),
            };
          }),
      );

      const pathData = await Promise.all(promises);

      const invalidPathIndex = pathData.findIndex((path) => !path);
      if (invalidPathIndex !== -1)
        return {
          success: false,
          message: "Invalid path",
          error: `Failed to find path: ${paths[invalidPathIndex]}`,
        };
      const filteredPathData = pathData.filter((path): path is PathFetch => path !== null);

      let isValid = true;
      let invalidPath: string | undefined;
      const validatedPaths: PathFetch[] = [];

      for (const path of filteredPathData) {
        if (!isValid) break;
        if (!path.data.length) {
          isValid = false;
          invalidPath = path.path;
          break;
        }

        for (const item of path.data) {
          if (path.index === 0) {
            if (item.parents !== decryptedRootId && item.parents !== decryptedSharedDrive) break;
            validatedPaths.push(path);
          } else {
            const previousPath = validatedPaths[path.index - 1];
            if (!previousPath) break;
            if (item.parents !== previousPath.data?.[0]?.id) break;
            validatedPaths.push(path);
          }
        }
      }
      if (validatedPaths.length !== filteredPathData.length) {
        isValid = false;
        invalidPath = filteredPathData[validatedPaths.length]?.path;
      }
      if (!isValid)
        return {
          success: false,
          message: "Invalid path",
          error: invalidPath ? `Failed to validate path: ${invalidPath}` : "Failed when validating paths",
        };

      const response = await Promise.all(
        validatedPaths.map(async (item) => ({
          id: await encryptionService.encrypt(item.data[0]?.id ?? ""),
          path: decodeURIComponent(item.path),
          mimeType: item.data[0]?.mimeType ?? "",
        })),
      );

      return {
        success: true,
        message: "Paths validated",
        data: response,
      };
    },
    60_000,
    (res) => res.success,
  );
}
