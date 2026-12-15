"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import styles from "./edit-mode.module.css";
import inline from "./inline-edit.module.css";

const EditMode = createContext({ editing: false, toggleEditing: () => {} });

export function useEditMode() {
  return useContext(EditMode);
}

export function EditModeProvider({ children }: { children: ReactNode }) {
  const [editing, setEditing] = useState(false);

  return (
    <EditMode.Provider value={{ editing, toggleEditing: () => setEditing((current) => !current) }}>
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
