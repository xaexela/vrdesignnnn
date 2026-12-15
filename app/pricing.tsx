"use client";

import { AutoScrollActivator, DndContext, DragOverlay, type DragEndEvent, type DragStartEvent, type Modifier } from "@dnd-kit/core";
import { SortableContext, arrayMove, rectSortingStrategy, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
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
type PricingDraft = { cards: PricingCard[]; files: Map<string, File> };
type PricingDrag = { card: PricingCard; rate?: PriceEntry };
type CategoryEdit = { change: (fields: Pick<Partial<PricingCard>, "title" | "description">) => void; add: () => void; remove: () => void };

const categoryKey = (id: string) => `category:${id}`;
const categoryLayout = (card: PricingCard) => ({ "--category-columns": Math.min(4, Math.max(1, card.prices.length)) }) as CSSProperties;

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
      <h4 className={styles.rateTitle} id={titleId} title={change ? undefined : name} aria-label={change ? label : undefined}>
        <InlineText value={name} onChange={edit("name")} label="Название позиции" placeholder="Название позиции"
          limit={maxServiceLength} multiline required />
      </h4>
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

function CategoryHeading({ card, edit, titleId }: { card: PricingCard; edit?: CategoryEdit; titleId?: string }) {
  return <header className={styles.categoryHeading}>
    <h3 className={styles.categoryTitle} id={titleId} aria-label={edit ? card.title || "Новая категория" : undefined}>
      <InlineText value={card.title} label="Название категории" placeholder="Новая категория" limit={maxServiceLength}
        onChange={edit && ((title) => edit.change({ title }))} multiline required />
    </h3>
    <p className={styles.categoryDescription} data-empty={!card.description || undefined}>
      <InlineText value={card.description} placeholder="Описание" label={`Описание: ${card.title || "Новая категория"}`}
        limit={maxDescriptionLength} onChange={edit && ((description) => edit.change({ description }))} multiline />
    </p>
  </header>;
}

function Category({ card, rates, edit, children }: { card: PricingCard; rates: string[]; edit?: CategoryEdit; children: ReactNode }) {
  const label = card.title || "Новая категория";
  const titleId = `pricing-category-${card.id}`;
  const { setNodeRef, isDragging, setActivatorNodeRef, attributes, listeners, transform, transition } = useSortable({
    id: categoryKey(card.id), data: { group: "categories", label }, disabled: !edit,
  });

  return <section ref={setNodeRef} className={styles.serviceGroup} aria-labelledby={titleId}
    style={{ ...categoryLayout(card), transform: CSS.Translate.toString(transform), transition }} data-dragging={isDragging || undefined}>
    <CategoryHeading card={card} edit={edit} titleId={titleId} />
    {edit && <div className={styles.categoryControls}>
      <button type="button" className={`${inline.icon} ${inline.grip}`} ref={setActivatorNodeRef}
        {...attributes} {...listeners} aria-label={`Перетащить категорию: ${label}`} />
      <button type="button" className={`${inline.icon} ${inline.add}`} aria-label={`Добавить позицию: ${label}`}
        disabled={card.prices.length >= 100} onClick={edit.add} />
      <button type="button" className={`${inline.icon} ${inline.remove}`} aria-label={`Удалить категорию: ${label}`} onClick={edit.remove} />
    </div>}
    <SortableContext items={rates} strategy={rectSortingStrategy}>
      <div className={styles.rateGrid}>{children}</div>
    </SortableContext>
  </section>;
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
  const [dragged, setDragged] = useState<PricingDrag>();
  const section = useRef<HTMLElement>(null);
  const sensors = useSortSensors();
  const keepInPricing = useCallback<Modifier>((motion) => confineSort(motion, section.current), []);
  const draft = editing ? pending : undefined;
  const savedGroups = useMemo(() => {
    const position = new Map(saved.rateOrder.map((id, index) => [id, index]));
    const rank = ({ id }: Price) => position.get(id) ?? position.size;
    return saved.cards.map((card) => ({ ...card, prices: [...card.prices].sort((a, b) => rank(a) - rank(b)) }));
  }, [saved]);
  const cards = draft?.cards ?? savedGroups;
  const rateOrder = cards.flatMap(({ prices }) => prices.map(({ id }) => id));
  const entries = new Map(cards.flatMap((card) => card.prices.map((price) => [
    price.id, { card, price, file: draft?.files.get(price.id) },
  ] as const)));
  const editable = editing && !saving;

  function updateDraft(change: (current: PricingDraft) => PricingDraft) {
    setDraft((current) => change(current ?? { cards: savedGroups, files: new Map() }));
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
    updateDraft((current) => ({ ...current, cards: [...current.cards, card] }));
  }

  function addRate(card: PricingCard) {
    const price = { id: crypto.randomUUID(), name: "", amount: "" };
    changeCategory(card.id, (current) => ({ ...current, prices: [...current.prices, price] }));
  }

  function removeRates(card: PricingCard, rate?: Price) {
    const removed = new Set((rate ? [rate] : card.prices).map(({ id }) => id));
    updateDraft((current) => ({
      cards: current.cards.flatMap((item) => item.id !== card.id ? [item] : rate
        ? [{ ...item, prices: item.prices.filter(({ id }) => !removed.has(id)) }] : []),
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
    const rate = entries.get(String(active.id));
    const card = rate?.card ?? cards.find(({ id }) => categoryKey(id) === active.id);
    if (card) setDragged({ card, rate });
  }

  function reorder({ active, over }: DragEndEvent) {
    setDragged(undefined);
    if (!over || active.id === over.id || !editable) return;
    if (active.data.current?.group === "categories") {
      const from = cards.findIndex(({ id }) => categoryKey(id) === active.id);
      const to = cards.findIndex(({ id }) => categoryKey(id) === over.id);
      if (from >= 0 && to >= 0) updateDraft((current) => ({ ...current, cards: arrayMove(current.cards, from, to) }));
      return;
    }

    const from = entries.get(String(active.id));
    const to = entries.get(String(over.id));
    if (!from || !to) return;
    const target = to.card.prices.findIndex(({ id }) => id === over.id);
    if (from.card.id === to.card.id) {
      const source = from.card.prices.findIndex(({ id }) => id === active.id);
      changeCategory(from.card.id, (card) => ({ ...card, prices: arrayMove(card.prices, source, target) }));
      return;
    }
    if (to.card.prices.length >= 100) return;
    const movingForward = rateOrder.indexOf(from.price.id) < rateOrder.indexOf(to.price.id);
    const insertAt = target + Number(movingForward);
    updateDraft((current) => ({ ...current, cards: current.cards.map((card) => {
      if (card.id === from.card.id) return { ...card, prices: card.prices.filter(({ id }) => id !== active.id) };
      if (card.id !== to.card.id) return card;
      return { ...card, prices: [...card.prices.slice(0, insertAt), from.price, ...card.prices.slice(insertAt)] };
    }) }));
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft || !editing || saving) return;
    if (draft.cards.some(({ title }) => !title.trim())) {
      setFeedback("Введите название категории.");
      return;
    }
    setSaving(true);
    setFeedback("");

    try {
      const sheet = JSON.stringify({ revision: saved.revision, cards: draft.cards, rateOrder });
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
            <button type="button" className={`${inline.icon} ${inline.add}`} aria-label="Добавить категорию"
              disabled={saving || cards.length >= 100} onClick={addCategory} />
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
          {cards.length > 0 && (
            <fieldset className={styles.priceCards} disabled={saving}>
              <DndContext id="pricing-sort" sensors={sensors} collisionDetection={sortCollision} modifiers={[keepInPricing]}
                autoScroll={pricingAutoScroll}
                onDragStart={beginSort} onDragCancel={() => setDragged(undefined)} onDragEnd={reorder}
                accessibility={{ screenReaderInstructions: sortInstructions }}>
                <SortableContext items={cards.map(({ id }) => categoryKey(id))} strategy={rectSortingStrategy}>
                  <div className={styles.groups} data-editing={editing || undefined}>
                    {cards.map((card) => (
                      <Category key={card.id} card={card} rates={rateOrder} edit={editable ? {
                        change: (fields) => changeCategory(card.id, (current) => ({ ...current, ...fields })),
                        add: () => addRate(card),
                        remove: () => removeRates(card),
                      } : undefined}>
                        {card.prices.map((price) => <RateCard key={price.id} entry={{ card, price, file: draft?.files.get(price.id) }}
                          edit={editable ? {
                            change: (fields) => changeRate(card, price.id, fields),
                            remove: () => removeRates(card, price),
                            selectFile: (file) => selectImage(price, file),
                            removeImage: () => removeImage(card, price),
                          } : undefined} />)}
                      </Category>
                    ))}
                  </div>
                </SortableContext>
                <SortDestination />
                <DragOverlay dropAnimation={null} style={{ pointerEvents: "none" }}>
                  {dragged && (dragged.rate
                    ? <div className={`${styles.rateCard} ${styles.dragPreview}`} aria-hidden="true"><RateContent {...dragged.rate} /></div>
                    : <div className={`${styles.serviceGroup} ${styles.dragGroup} ${styles.dragPreview}`} style={categoryLayout(dragged.card)} aria-hidden="true">
                      <CategoryHeading card={dragged.card} />
                      <div className={styles.rateGrid}>
                        {dragged.card.prices.map((price) => <div key={price.id} className={styles.rateCard}>
                          <RateContent card={dragged.card} price={price} file={draft?.files.get(price.id)} />
                        </div>)}
                      </div>
                    </div>)}
                </DragOverlay>
              </DndContext>
            </fieldset>
          )}
        </form>
      </div>
    </section>
  );
}
