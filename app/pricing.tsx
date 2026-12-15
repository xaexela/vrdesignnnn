"use client";

import { AutoScrollActivator, DndContext, DragOverlay, type DragEndEvent, type DragStartEvent, type Modifier } from "@dnd-kit/core";
import { SortableContext, arrayMove, rectSortingStrategy, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useEditMode } from "./edit-mode";
import inline from "./inline-edit.module.css";
import { confineSort, SortDestination, sortCollision, sortInstructions, useSortSensors } from "./inline-sort";
import { ServiceIllustration } from "./service-illustration";
import {
  maxDescriptionLength, maxPriceLength, maxServiceLength, type Price, type PricingCard, type PricingSheet,
} from "./pricing-data";
import styles from "./pricing.module.css";

const pricingAutoScroll = { activator: AutoScrollActivator.DraggableRect, threshold: { x: .1, y: .11 } };
const imageTypes = "image/jpeg,image/png,image/webp,image/gif";

type PriceEntry = { card: PricingCard; price: Price; file?: File };
type PricingDraft = Pick<PricingSheet, "cards" | "rateOrder"> & { files: Map<string, File> };

function InlineText({ value, onChange, label, placeholder, limit, required, multiline }: {
  value?: string | null;
  onChange?: (text: string) => void;
  label: string;
  placeholder?: string;
  limit: number;
  required?: boolean;
  multiline?: boolean;
}) {
  if (!onChange) return value;
  const props = { "aria-label": label, placeholder, maxLength: limit, required, value: value ?? "" };

  return (
    <span className={styles.inlineField} data-multiline={multiline ? "" : undefined} data-value={value || placeholder || " "}>
      {multiline
        ? <textarea {...props} rows={1} onChange={(event) => onChange(event.target.value)} />
        : <input {...props} onChange={(event) => onChange(event.target.value)} />}
    </span>
  );
}

function RateImage({ file, imageId }: { file?: File; imageId?: string | null }) {
  const image = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const node = image.current;
    if (!file || !node) return;
    const url = URL.createObjectURL(file);
    node.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  if (!file && !imageId) return null;
  /* eslint-disable-next-line @next/next/no-img-element -- Draft files use object URLs and published photos are resized on save. */
  return <img key={file ? "draft" : imageId} ref={image} className={styles.rateImage}
    alt="" decoding="async" src={file ? undefined : `/api/pricing/images/${imageId}`} />;
}

function RateContent({ price, card, file, titleId, change }: PriceEntry & {
  titleId?: string;
  change?: (field: "name" | "amount" | "usd" | "detail", value: string) => void;
}) {
  const { name, amount, usd, detail } = price;
  const label = name || "Новая позиция";
  const edit = (field: "name" | "amount" | "usd" | "detail") => change && ((value: string) => change(field, value));

  return <>
    <div className={styles.cardMedia}>
      {file || price.imageId ? <RateImage file={file} imageId={price.imageId} /> : <ServiceIllustration kind={card.kind} name={name} />}
    </div>
    <div className={styles.cardCopy}>
      <h3 className={styles.rateTitle} id={titleId} title={change ? undefined : name} aria-label={change ? label : undefined}>
        <InlineText value={name} onChange={edit("name")} label="Название позиции" placeholder="Название позиции"
          limit={maxServiceLength} multiline required />
      </h3>
      <p className={styles.categoryName} title={card.description ?? card.title}>{card.title || "Новая категория"}</p>
      {(detail || change) && <p className={styles.detail} data-empty={!detail || undefined} title={change ? undefined : detail ?? undefined}>
        <InlineText value={detail} onChange={edit("detail")} label={`Уточнение: ${label}`} placeholder="Уточнение"
          limit={maxDescriptionLength} multiline />
      </p>}
    </div>
    <div className={styles.price}>
      <p className={styles.amount} title={change ? undefined : amount}>
        <InlineText value={amount} onChange={edit("amount")} label={`Цена в рублях: ${label}`}
          placeholder="₽" limit={maxPriceLength} multiline required />
      </p>
      {(usd || change) && <p className={styles.usd} data-empty={!usd || undefined} title={change ? undefined : usd ?? undefined}>
        <InlineText value={usd} onChange={edit("usd")} label={`Цена в долларах: ${label}`}
          placeholder="USD" limit={maxPriceLength} multiline />
      </p>}
    </div>
  </>;
}

function RateCard({ entry, edit }: {
  entry: PriceEntry;
  edit?: {
    change: (fields: Partial<Price>) => void;
    remove: () => void;
    selectFile: (file: File) => void;
    removeImage: () => void;
  };
}) {
  const { price, file } = entry;
  const label = price.name || "Новая позиция";
  const titleId = `pricing-rate-${price.id}`;
  const input = useRef<HTMLInputElement>(null);
  const [fileOver, setFileOver] = useState(false);
  const { setNodeRef, isDragging, setActivatorNodeRef, attributes, listeners, transform, transition } = useSortable({
    id: price.id, data: { group: "rates", label }, disabled: !edit,
  });

  return <article ref={setNodeRef} className={styles.rateCard} aria-labelledby={titleId}
    style={{ transform: CSS.Translate.toString(transform), transition }} data-illustrated=""
    data-dragging={isDragging || undefined} data-file-over={fileOver || undefined}
    onDragOver={edit && ((event) => {
      if (!event.dataTransfer.types.includes("Files")) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "copy";
      setFileOver(true);
    })}
    onDragLeave={edit && ((event) => {
      if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setFileOver(false);
    })}
    onDrop={edit && ((event) => {
      if (!event.dataTransfer.types.includes("Files")) return;
      event.preventDefault();
      setFileOver(false);
      const selected = event.dataTransfer.files[0];
      if (selected) edit.selectFile(selected);
    })}>
    <RateContent {...entry} titleId={titleId} change={edit && ((field, value) => edit.change({ [field]: value }))} />
    {edit && <div className={styles.cardControls}>
      <button type="button" className={`${inline.icon} ${inline.grip}`} ref={setActivatorNodeRef}
        {...attributes} {...listeners} aria-label={`Перетащить: ${label}`} />
      <div className={styles.imageControls}>
        <input ref={input} type="file" accept={imageTypes} hidden onChange={(event) => {
          const selected = event.target.files?.[0];
          if (selected) edit.selectFile(selected);
          event.target.value = "";
        }} />
        <button className={`${inline.icon} ${inline.image}`} type="button"
          aria-label={`${file || price.imageId ? "Заменить" : "Загрузить"} изображение: ${label}`}
          onClick={() => input.current?.click()} />
        {(file || price.imageId) && <button className={`${inline.icon} ${inline.cancel}`} type="button"
          aria-label={`Вернуть иллюстрацию: ${label}`} onClick={edit.removeImage} />}
        <button className={`${inline.icon} ${inline.remove}`} type="button"
          aria-label={`Удалить: ${label}`} onClick={edit.remove} />
      </div>
    </div>}
  </article>;
}

export function Pricing({ initialSheet }: { initialSheet: PricingSheet }) {
  const { editing } = useEditMode();
  const [saved, setSaved] = useState(initialSheet);
  const [pending, setDraft] = useState<PricingDraft>();
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [dragged, setDragged] = useState<PriceEntry>();
  const section = useRef<HTMLElement>(null);
  const categories = useRef<HTMLDetailsElement>(null);
  const sensors = useSortSensors();
  const keepInPricing = useCallback<Modifier>((motion) => confineSort(motion, section.current), []);
  const draft = editing ? pending : undefined;
  const { cards, rateOrder } = draft ?? saved;
  const entries = new Map(cards.flatMap((card) => card.prices.map((price) => [
    price.id, { card, price, file: draft?.files.get(price.id) },
  ] as const)));
  const editable = editing && !saving;

  function updateDraft(change: (current: PricingDraft) => PricingDraft) {
    setDraft((current) => change(current ?? { cards: saved.cards, rateOrder: saved.rateOrder, files: new Map() }));
  }

  function changeCategory(id: string, change: (card: PricingCard) => PricingCard) {
    updateDraft((current) => ({ ...current, cards: current.cards.map((card) => card.id === id ? change(card) : card) }));
  }

  function changeRate(card: PricingCard, id: string, fields: Partial<Price>) {
    changeCategory(card.id, (current) => ({
      ...current, prices: current.prices.map((price) => price.id === id ? { ...price, ...fields } : price),
    }));
  }

  function addCategory() {
    const card: PricingCard = { id: crypto.randomUUID(), kind: "other", title: "", prices: [{ id: crypto.randomUUID(), name: "", amount: "" }] };
    updateDraft((current) => ({ ...current, cards: [...current.cards, card], rateOrder: [...current.rateOrder, card.prices[0].id] }));
  }

  function addRate(card: PricingCard) {
    const price = { id: crypto.randomUUID(), name: "", amount: "" };
    updateDraft((current) => ({
      ...current,
      cards: current.cards.map((item) => item.id === card.id ? { ...item, prices: [...item.prices, price] } : item),
      rateOrder: [...current.rateOrder, price.id],
    }));
  }

  function removeRates(card: PricingCard, rate?: Price) {
    const removed = new Set((rate ? [rate] : card.prices).map(({ id }) => id));
    updateDraft((current) => ({
      cards: current.cards.flatMap((item) => item.id !== card.id ? [item] : rate
        ? [{ ...item, prices: item.prices.filter(({ id }) => !removed.has(id)) }] : []),
      rateOrder: current.rateOrder.filter((id) => !removed.has(id)),
      files: new Map([...current.files].filter(([id]) => !removed.has(id))),
    }));
  }

  function selectImage(price: Price, file: File) {
    if (!file.size || (file.type && !imageTypes.split(",").includes(file.type))) {
      setFeedback("Выберите изображение в формате JPEG, PNG, WebP или GIF.");
      return;
    }
    setFeedback("");
    updateDraft((current) => ({ ...current, files: new Map(current.files).set(price.id, file) }));
  }

  function removeImage(card: PricingCard, price: Price) {
    updateDraft((current) => {
      const files = new Map(current.files);
      files.delete(price.id);
      return {
        ...current, files,
        cards: current.cards.map((item) => item.id !== card.id ? item : {
          ...item, prices: item.prices.map((item) => item.id === price.id ? { ...item, imageId: null } : item),
        }),
      };
    });
  }

  function beginSort({ active }: DragStartEvent) {
    setDragged(entries.get(String(active.id)));
  }

  function reorder({ active, over }: DragEndEvent) {
    setDragged(undefined);
    if (!over || active.id === over.id || !editable) return;
    const from = rateOrder.indexOf(String(active.id));
    const to = rateOrder.indexOf(String(over.id));
    if (from >= 0 && to >= 0) updateDraft((current) => ({ ...current, rateOrder: arrayMove(current.rateOrder, from, to) }));
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft || !editing || saving) return;
    if (draft.cards.some(({ title }) => !title.trim())) {
      if (categories.current) categories.current.open = true;
      setFeedback("Введите название категории.");
      return;
    }
    setSaving(true);
    setFeedback("");

    try {
      const sheet = JSON.stringify({ revision: saved.revision, cards: draft.cards, rateOrder: draft.rateOrder });
      const form = new FormData();
      form.set("sheet", sheet);
      for (const [id, file] of draft.files) form.set(id, file);
      const response = await fetch("/api/pricing", {
        method: "PUT",
        headers: draft.files.size ? undefined : { "Content-Type": "application/json" },
        body: draft.files.size ? form : sheet,
      });

      if (response.status === 409) {
        setFeedback("Прайс уже обновили. Перезагрузите страницу, чтобы открыть актуальную версию.");
      } else if (response.status === 403) {
        setFeedback("Сессия истекла.");
      } else if (response.status === 400) {
        setFeedback("Проверьте названия услуг и цены в рублях.");
      } else if (response.status === 415) {
        setFeedback("Одно из изображений не удалось открыть. Замените его или верните иллюстрацию.");
      } else if (!response.ok) {
        setFeedback("Сохранение не удалось. Попробуйте ещё раз.");
      } else {
        const updated: PricingSheet = await response.json();
        setSaved(updated);
        setDraft(undefined);
        setFeedback("Прайс сохранён.");
      }
    } catch {
      setFeedback("Сохранение не удалось. Попробуйте ещё раз.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section ref={section} className={styles.pricing} id="services" aria-label="Услуги и цены" tabIndex={-1}>
      <div className={styles.content}>
        <div className={styles.pricingHeader}>
          {editing && <div className={styles.editorToolbar}>
            <p className={styles.editorStatus} role="status">{feedback}</p>
            <details className={styles.categoryEditor} ref={categories}>
              <summary className={`${inline.icon} ${inline.categories}`} aria-label="Категории услуг" title="Категории услуг" />
              <fieldset className={styles.categoryPanel} disabled={saving}>
                <legend className={styles.srOnly}>Категории услуг</legend>
                {cards.map((card) => (
                  <div className={styles.categoryEditorRow} key={card.id}>
                    <div className={styles.categoryHeader}>
                      <strong><InlineText value={card.title} placeholder="Новая категория" label="Название категории" limit={maxServiceLength}
                        onChange={(title) => changeCategory(card.id, (current) => ({ ...current, title }))} multiline /></strong>
                      <button type="button" className={`${inline.icon} ${inline.add}`} aria-label={`Добавить позицию: ${card.title}`}
                        disabled={card.prices.length >= 100} onClick={() => addRate(card)} />
                      <button type="button" className={`${inline.icon} ${inline.remove}`} aria-label={`Удалить категорию: ${card.title}`}
                        onClick={() => removeRates(card)} />
                    </div>
                    <p className={styles.categoryDescription}>
                      <InlineText value={card.description} placeholder="Описание" label={`Описание: ${card.title || "Новая категория"}`}
                        limit={maxDescriptionLength} onChange={(description) => changeCategory(card.id, (current) => ({ ...current, description }))} multiline />
                    </p>
                  </div>
                ))}
                <button type="button" className={`${inline.icon} ${inline.add}`} aria-label="Добавить категорию"
                  disabled={cards.length >= 100} onClick={addCategory} />
              </fieldset>
            </details>
            {draft && <>
              <button type="button" className={`${inline.icon} ${inline.cancel}`} aria-label="Отменить изменения прайса"
                disabled={saving} onClick={() => { setDraft(undefined); setFeedback(""); }} />
              <button type="submit" form="pricing-editor" className={`${inline.icon} ${inline.save}`}
                data-busy={saving ? "" : undefined} aria-label={saving ? "Сохраняем прайс" : "Сохранить прайс"}
                disabled={saving} />
            </>}
          </div>}
        </div>
        <form id="pricing-editor" onSubmit={save}>
          {rateOrder.length > 0 && (
            <fieldset className={styles.priceCards} disabled={saving}>
              <DndContext id="pricing-sort" sensors={sensors} collisionDetection={sortCollision} modifiers={[keepInPricing]}
                autoScroll={pricingAutoScroll}
                onDragStart={beginSort} onDragCancel={() => setDragged(undefined)} onDragEnd={reorder}
                accessibility={{ screenReaderInstructions: sortInstructions }}>
                <SortableContext items={rateOrder} strategy={rectSortingStrategy}>
                  <div className={styles.rateGrid} data-editing={editing || undefined}>
                    {rateOrder.map((id) => {
                      const entry = entries.get(id);
                      if (!entry) return null;
                      const { card, price } = entry;
                      return (
                        <RateCard key={id} entry={entry} edit={editable ? {
                          change: (fields) => changeRate(card, id, fields),
                          remove: () => removeRates(card, price),
                          selectFile: (file) => selectImage(price, file),
                          removeImage: () => removeImage(card, price),
                        } : undefined} />
                      );
                    })}
                  </div>
                </SortableContext>
                <SortDestination />
                <DragOverlay dropAnimation={null} style={{ pointerEvents: "none" }}>
                  {dragged && <div className={`${styles.rateCard} ${styles.dragPreview}`} data-illustrated="" aria-hidden="true">
                    <RateContent {...dragged} />
                  </div>}
                </DragOverlay>
              </DndContext>
            </fieldset>
          )}
        </form>
      </div>
    </section>
  );
}
