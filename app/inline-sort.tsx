import {
  KeyboardSensor, PointerSensor, closestCenter, pointerWithin, useDndContext, useSensor, useSensors,
  type CollisionDetection, type Modifier,
} from "@dnd-kit/core";
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable";

export function useSortSensors() {
  return useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
}

export const sortInstructions = {
  draggable: "Нажмите пробел, чтобы взять элемент, стрелки для перемещения и пробел, чтобы положить его. Escape отменяет перемещение.",
};

export const sortCollision: CollisionDetection = (args) => {
  const group = args.active.data.current?.group;
  const candidates = args.droppableContainers.filter((item) => item.data.current?.group === group);
  const scoped = { ...args, droppableContainers: candidates };
  if (!args.pointerCoordinates) return closestCenter(scoped);

  const direct = pointerWithin(scoped);
  if (direct.length) return direct;

  // Keep the nearest slot active in gutters and between rows.
  const { x, y } = args.pointerCoordinates;
  return closestCenter({ ...scoped, collisionRect: { left: x, right: x, top: y, bottom: y, width: 0, height: 0 } });
};

type SortMotion = Pick<Parameters<Modifier>[0], "draggingNodeRect" | "transform">;

export function confineSort({ draggingNodeRect: item, transform }: SortMotion, section?: Element | null) {
  if (!section || !item) return transform;
  const bounds = section.getBoundingClientRect();
  return {
    ...transform,
    x: Math.max(bounds.left - item.left, Math.min(transform.x, bounds.right - item.right)),
    y: Math.max(bounds.top - item.top, Math.min(transform.y, bounds.bottom - item.bottom)),
  };
}

export function SortDestination() {
  const { active, over } = useDndContext();
  if (!active || !over) return null;
  const { left, top, width, height } = over.rect;
  return <div className="sort-destination" aria-hidden="true" style={{ left, top, width, height }} />;
}
