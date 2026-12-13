"use client";

import { getSheet, type Sheet } from "./sheet";
import { useStore } from "./store";

/** The sheet the user is working through (persisted), falling back to the first registered sheet. */
export function useActiveSheet(): Sheet {
  return getSheet(useStore().activeSheet);
}
