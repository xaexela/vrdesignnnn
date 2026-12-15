"use client";

import { DndContext, DragOverlay, type DragEndEvent, type Modifier } from "@dnd-kit/core";
import { SortableContext, arrayMove, rectSortingStrategy } from "@dnd-kit/sortable";
import Image from "next/image";
import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import { useEditMode } from "./edit-mode";
import {
  acceptedImageTypes, maxGalleryImages, type GalleryDraftImage, type GalleryImage, type GalleryState,
  type GalleryUploadState, type UploadedImage,
} from "./gallery-data";
import inline from "./inline-edit.module.css";
import { confineSort, SortDestination, sortCollision, sortInstructions, useSortSensors } from "./inline-sort";
import { galleryWork, WorkWall } from "./work-wall";
import styles from "./gallery-editor.module.css";

type EditorImage = GalleryImage | GalleryDraftImage;
const allowedTypes = new Set(acceptedImageTypes.split(","));
const galleryAutoScroll = {
  canScroll: (element: Element) => element.classList.contains("gallery-row"),
  threshold: { x: .07, y: 0 },
  acceleration: 5,
};

export function GalleryEditor({ initial }: { initial: GalleryState }) {
  const { editing } = useEditMode();
  const [saved, setSaved] = useState(initial);
  const [draft, setDraft] = useState<EditorImage[]>(initial.images);
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [draggingFiles, setDraggingFiles] = useState(false);
  const [dragged, setDragged] = useState<EditorImage>();
  const section = useRef<HTMLDivElement>(null);
  const keepInScene = useCallback<Modifier>((motion) => confineSort(motion, section.current?.closest(".portfolio")), []);
  const sensors = useSortSensors();
  const urls = useRef(new Set<string>());
  const queue = useRef(new Map<string, GalleryDraftImage>());
  const transfers = useRef(new Map<string, XMLHttpRequest>());
  const changed = draft.length !== saved.images.length || draft.some((item, index) => item.id !== saved.images[index]?.id);
  const pending = draft.some((item) => "upload" in item && item.upload.phase !== "ready");

  useEffect(() => {
    const previews = urls.current;
    const waiting = queue.current;
    const requests = transfers.current;
    return () => {
      waiting.clear();
      const active = [...requests.values()];
      requests.clear();
      active.forEach((request) => request.abort());
      for (const url of previews) URL.revokeObjectURL(url);
      previews.clear();
    };
  }, []);

  function updateUpload(id: string, upload: GalleryUploadState) {
    setDraft((current) => current.map((item) => item.id === id && "upload" in item
      ? { ...item, upload, label: upload.phase === "ready" ? upload.image.label : item.label }
      : item));
  }

  function pumpUploads() {
    while (transfers.current.size < 2) {
      const item = queue.current.values().next().value;
      if (!item) return;
      queue.current.delete(item.id);

      const request = new XMLHttpRequest();
      transfers.current.set(item.id, request);
      request.open("PUT", `/api/gallery/uploads/${item.id}?${new URLSearchParams({ name: item.file.name })}`);
      request.responseType = "json";
      updateUpload(item.id, { phase: "uploading" });

      request.upload.onload = () => updateUpload(item.id, { phase: "processing" });
      request.onload = () => {
        const image = request.response as UploadedImage | null;
        if (request.status === 201 && image?.id === item.id) {
          updateUpload(item.id, { phase: "ready", image });
          return;
        }
        const message = request.status === 415 ? "Не удалось прочитать изображение."
          : request.status === 403 ? "Сессия истекла." : "Не удалось загрузить изображение.";
        updateUpload(item.id, { phase: "error", message });
      };
      request.onerror = () => updateUpload(item.id, { phase: "error", message: "Загрузка прервалась." });
      request.onloadend = () => {
        if (transfers.current.get(item.id) !== request) return;
        transfers.current.delete(item.id);
        pumpUploads();
      };
      request.send(item.file);
    }
  }

  function releaseUpload(item: EditorImage, discard: boolean) {
    if (!("upload" in item)) return;
    queue.current.delete(item.id);
    const request = transfers.current.get(item.id);
    transfers.current.delete(item.id);
    request?.abort();
    URL.revokeObjectURL(item.original);
    urls.current.delete(item.original);
    if (discard && item.upload.phase !== "queued") {
      void fetch(`/api/gallery/uploads/${item.id}`, { method: "DELETE" }).catch(() => undefined);
    }
  }

  function addFiles(files: FileList, before = draft.length) {
    if (saving || !files.length) return;
    const additions: GalleryDraftImage[] = [];
    let invalid = false;
    let full = false;
    for (const file of files) {
      if (!file.size || (file.type && !allowedTypes.has(file.type))) {
        invalid = true;
        continue;
      }
      if (draft.length + additions.length >= maxGalleryImages) {
        full = true;
        break;
      }
      const original = URL.createObjectURL(file);
      urls.current.add(original);
      const item: GalleryDraftImage = { id: crypto.randomUUID(), file, original, label: file.name, upload: { phase: "queued" } };
      additions.push(item);
      queue.current.set(item.id, item);
    }

    setDraft((current) => [...current.slice(0, before), ...additions, ...current.slice(before)]);
    setMessage(full ? "В галерее уже максимум изображений." : invalid ? "Поддерживаются JPEG, PNG, WebP и GIF." : "");
    pumpUploads();
  }

  const dropFiles = useEffectEvent((event: DragEvent) => {
    const files = event.dataTransfer?.files;
    if (!files?.length) return;
    event.preventDefault();
    setDraggingFiles(false);
    const tile = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-gallery-id]") : null;
    const index = draft.findIndex(({ id }) => id === tile?.dataset.galleryId);
    addFiles(files, index < 0 ? draft.length : index);
  });

  useEffect(() => {
    if (!editing) return;
    const region = section.current?.closest(".portfolio");
    if (!region) return;

    function dragOver(event: Event) {
      const drag = event as DragEvent;
      if (!drag.dataTransfer?.types.includes("Files")) return;
      event.preventDefault();
      drag.dataTransfer.dropEffect = "copy";
      setDraggingFiles(true);
    }
    function dragLeave(event: Event) {
      const next = (event as DragEvent).relatedTarget;
      if (!(next instanceof Node) || !region?.contains(next)) setDraggingFiles(false);
    }
    function drop(event: Event) {
      dropFiles(event as DragEvent);
    }

    region.addEventListener("dragover", dragOver);
    region.addEventListener("dragleave", dragLeave);
    region.addEventListener("drop", drop);
    return () => {
      region.removeEventListener("dragover", dragOver);
      region.removeEventListener("dragleave", dragLeave);
      region.removeEventListener("drop", drop);
    };
  }, [editing]);

  function reorder({ active, over }: DragEndEvent) {
    setDragged(undefined);
    if (saving || !over || active.id === over.id) return;
    const from = draft.findIndex(({ id }) => id === active.id);
    const to = draft.findIndex(({ id }) => id === over.id);
    if (from >= 0 && to >= 0) setDraft((current) => arrayMove(current, from, to));
  }

  function remove(id: string) {
    const image = draft.find((item) => item.id === id);
    if (!image) return;
    releaseUpload(image, true);
    setDraft((current) => current.filter((item) => item.id !== id));
    pumpUploads();
  }

  function retry(id: string) {
    const image = draft.find((item) => item.id === id);
    if (!image || !("upload" in image) || image.upload.phase !== "error") return;
    updateUpload(id, { phase: "queued" });
    queue.current.set(id, image);
    pumpUploads();
  }

  function reset() {
    draft.forEach((item) => releaseUpload(item, true));
    setDraft(saved.images);
    setMessage("");
  }

  async function save() {
    if (!changed || saving || pending) return;
    setSaving(true);
    setMessage("");

    const form = new FormData();
    form.set("revision", saved.revision ?? "");
    form.set("order", JSON.stringify(draft.map(({ id }) => id)));
    try {
      const response = await fetch("/api/gallery", { method: "PUT", body: form });
      if (response.status === 403) {
        setMessage("Сессия истекла.");
      } else if (response.status === 409) {
        setMessage("Галерею уже обновили. Перезагрузите страницу, чтобы открыть актуальную версию.");
      } else if (response.status === 422) {
        setMessage("Загрузка устарела. Повторите её перед сохранением.");
        for (const item of draft) if ("upload" in item) updateUpload(item.id, { phase: "error", message: "Загрузка устарела." });
      } else if (!response.ok) {
        setMessage("Галерею сохранить не удалось. Попробуйте ещё раз.");
      } else {
        const updated: GalleryState = await response.json();
        draft.forEach((item) => releaseUpload(item, false));
        setSaved(updated);
        setDraft(updated.images);
        setMessage("Галерея сохранена.");
      }
    } catch {
      setMessage("Галерею сохранить не удалось. Попробуйте ещё раз.");
    } finally {
      setSaving(false);
    }
  }

  const images = editing ? draft : saved.images;

  return (
    <div ref={section} className={styles.wall} data-upload-target={editing && draggingFiles ? "" : undefined}>
      <DndContext id="gallery-sort" sensors={sensors} collisionDetection={sortCollision} modifiers={[keepInScene]}
        autoScroll={galleryAutoScroll} onDragEnd={reorder}
        onDragStart={({ active }) => setDragged(draft.find(({ id }) => id === active.id))}
        onDragCancel={() => setDragged(undefined)} accessibility={{ screenReaderInstructions: sortInstructions }}>
        <SortableContext items={images.map(({ id }) => id)} strategy={rectSortingStrategy}>
          <WorkWall images={images} sorting={!!dragged} editing={editing ? { disabled: saving, remove, retry } : undefined} />
        </SortableContext>
        <SortDestination />
        <DragOverlay dropAnimation={null}>
          {dragged && <Image src={galleryWork(dragged).image} alt="" className={styles.dragged} unoptimized />}
        </DragOverlay>
      </DndContext>
      {editing && <div className={styles.actions} role="group" aria-label="Галерея">
        <p className={styles.status} role="status">{message}</p>
        <label className={`${styles.upload} ${inline.icon} ${inline.add}`}>
          <input type="file" accept={acceptedImageTypes} multiple disabled={saving} aria-label="Добавить изображения"
            onChange={(event) => {
              if (event.currentTarget.files) addFiles(event.currentTarget.files);
              event.currentTarget.value = "";
            }} />
        </label>
        {changed && <>
          <button type="button" className={`${inline.icon} ${inline.cancel}`} aria-label="Отменить изменения галереи"
            disabled={saving} onClick={reset} />
          <button type="button" className={`${inline.icon} ${inline.save}`} data-busy={saving ? "" : undefined}
            aria-label={saving ? "Сохраняем галерею" : "Сохранить галерею"} disabled={saving || pending} onClick={() => void save()} />
        </>}
      </div>}
    </div>
  );
}
