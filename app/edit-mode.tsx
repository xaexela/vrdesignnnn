"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import styles from "./edit-mode.module.css";
import inline from "./inline-edit.module.css";

const EditMode = createContext({ editing: false, toggleEditing: () => {} });
const editModeKey = "vrdesign-edit-mode";

export function useEditMode() {
  return useContext(EditMode);
}

export function getAdminSessionStatus(signal: AbortSignal) {
  return fetch("/api/admin-auth/session", { cache: "no-store", signal })
    .then((response) => response.status, () => undefined);
}

export function EditModeProvider({ children }: { children: ReactNode }) {
  const [editing, setEditing] = useState<boolean | null>(null);

  useEffect(() => {
    try {
      if (editing !== null) {
        if (editing) window.sessionStorage.setItem(editModeKey, "1");
        else window.sessionStorage.removeItem(editModeKey);
        return;
      }
      if (window.sessionStorage.getItem(editModeKey) !== "1") return;
    } catch {
      // Editing remains available when the browser blocks storage.
      return;
    }

    const controller = new AbortController();
    void getAdminSessionStatus(controller.signal).then((status) => {
      if (controller.signal.aborted || (status !== 204 && status !== 401)) return;
      setEditing((current) => current ?? (status === 204));
    });
    return () => controller.abort();
  }, [editing]);

  return (
    <EditMode.Provider value={{ editing: editing === true, toggleEditing: () => setEditing((current) => !current) }}>
      {children}
      {editing && (
        <aside className={styles.bar} aria-label="Режим редактирования">
          <strong>Режим редактирования</strong>
          <div className={styles.actions}>
            <button type="button" className={`${inline.icon} ${inline.close} ${styles.modeControl}`}
              aria-label="Закрыть режим" onClick={() => setEditing(false)} />
            <form action="/api/admin-auth/logout" method="post">
              <button type="submit" className={`${inline.icon} ${inline.exit} ${styles.modeControl}`}
                aria-label="Выйти из Discord" />
            </form>
          </div>
        </aside>
      )}
    </EditMode.Provider>
  );
}
