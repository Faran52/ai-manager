export interface SplitPath {
  readonly name: string;
  readonly directory: string;
}

/*
 * The name carries the row and the directory sits under it: a full path per row is
 * forty copies of the same prefix hiding the one part that differs.
 */
export const splitPath = (path: string, projectPath: string | undefined): SplitPath => {
  const relative = projectPath != null && path.startsWith(projectPath)
    ? path
        .slice(projectPath.length)
        .replace(/^\//u, '')
    : path;
  const cut = relative.lastIndexOf('/');

  const parts: SplitPath = {
    name: cut === -1 ? relative : relative.slice(cut + 1),
    directory: cut === -1 ? '' : relative.slice(0, cut),
  };
  return parts;
};
