"use client";

import { Beef, Check, Leaf } from "lucide-react";
import { getCourseOptions, getMenuOptionDescription, getMenuOptionLabel } from "@/lib/menu/queries/menu-options";
import type {
  CourseSelection,
  MenuCourse,
  MenuDiet,
  MenuOptionIndex,
  WeddingMenuCatalog,
} from "@/lib/menu/types";
import {
  MENU_COURSE_LABELS,
  MENU_COURSES,
  MENU_DIET_LABELS,
  deriveIsVegetarianFromMealChoice,
} from "@/lib/menu/types";
import { cn } from "@/lib/utils";

const sans = () => ({ fontFamily: "var(--font-sans)" }) as const;
const display = () => ({ fontFamily: "var(--font-display)" }) as const;

export type AttendeeMealState = {
  attendee_slot: number;
  isVegetarian: boolean | null;
  entrada: CourseSelection | null;
  principal: CourseSelection | null;
  postre: CourseSelection | null;
};

export function createEmptyAttendeeMeal(slot: number): AttendeeMealState {
  return {
    attendee_slot: slot,
    isVegetarian: null,
    entrada: null,
    principal: null,
    postre: null,
  };
}

const STANDARD_ONLY_DIETS: MenuDiet[] = ["standard"];

function normalizePostreDiet(diet: MenuDiet | undefined, legacyDiet: MenuDiet): MenuDiet {
  const raw = diet ?? legacyDiet;
  if (raw === "vegetarian" || raw === "vegetarian_fixed") return "standard";
  return raw;
}

function fixedVegetarianSelection(): CourseSelection {
  return { diet: "vegetarian_fixed", option_index: 1 };
}

export function isAttendeeMealComplete(state: AttendeeMealState): boolean {
  return state.entrada !== null && state.principal !== null && state.postre !== null;
}

function rowToCourseSelection(
  diet: MenuDiet | undefined,
  option: MenuOptionIndex
): CourseSelection {
  return {
    diet: diet ?? "standard",
    option_index: option,
  };
}

export function initAttendeeMealsFromRows(
  count: number,
  existing: Array<{
    attendee_slot: number;
    entrada_diet?: MenuDiet;
    entrada_option: MenuOptionIndex;
    principal_diet?: MenuDiet;
    principal_option: MenuOptionIndex;
    postre_diet?: MenuDiet;
    postre_option: MenuOptionIndex;
    is_vegetarian?: boolean;
  }>
): AttendeeMealState[] {
  return Array.from({ length: count }, (_, i) => {
    const slot = i + 1;
    const row = existing.find((c) => c.attendee_slot === slot);
    if (!row) return createEmptyAttendeeMeal(slot);

    const legacyDiet: MenuDiet = row.is_vegetarian ? "vegetarian" : "standard";

    return {
      attendee_slot: slot,
      isVegetarian: row.is_vegetarian ?? null,
      entrada: rowToCourseSelection(row.entrada_diet ?? legacyDiet, row.entrada_option),
      principal: rowToCourseSelection(row.principal_diet ?? legacyDiet, row.principal_option),
      postre: rowToCourseSelection(
        normalizePostreDiet(row.postre_diet, legacyDiet),
        row.postre_option
      ),
    };
  });
}

export function mealStateToPayload(state: AttendeeMealState) {
  if (!isAttendeeMealComplete(state)) return null;
  const entrada = state.entrada as CourseSelection;
  const principal = state.principal as CourseSelection;
  const postre = state.postre as CourseSelection;

  return {
    attendee_slot: state.attendee_slot,
    entrada_diet: entrada.diet,
    entrada_option: entrada.option_index,
    principal_diet: principal.diet,
    principal_option: principal.option_index,
    postre_diet: postre.diet,
    postre_option: postre.option_index,
    is_vegetarian: deriveIsVegetarianFromMealChoice({ principal_diet: principal.diet }),
  };
}

function MemMealReviewDietChip({ diet }: { diet: MenuDiet }) {
  const isVeg = diet === "vegetarian" || diet === "vegetarian_fixed";
  return (
    <span
      className={cn(
        "mem-meal-review__diet-chip",
        isVeg && "mem-meal-review__diet-chip--veg"
      )}
    >
      {isVeg ? (
        <Leaf className="mem-meal-review__diet-chip-icon" aria-hidden />
      ) : (
        <Beef className="mem-meal-review__diet-chip-icon" aria-hidden />
      )}
      {MENU_DIET_LABELS[diet]}
    </span>
  );
}

function getCourseSelection(state: AttendeeMealState, course: MenuCourse): CourseSelection | null {
  return state[course];
}

function selectionKey(sel: CourseSelection): string {
  return `${sel.diet}-${sel.option_index}`;
}

function isSameSelection(a: CourseSelection | null, b: CourseSelection): boolean {
  return a !== null && a.diet === b.diet && a.option_index === b.option_index;
}

function MealOptionRow({
  label,
  description,
  isVegetarian,
  active,
  onClick,
  disabled,
  isLast,
}: {
  label: string;
  description?: string;
  isVegetarian: boolean;
  active: boolean;
  onClick: () => void;
  disabled?: boolean;
  isLast?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "mem-meal-row group w-full",
        active && "mem-meal-row--active",
        isVegetarian && "mem-meal-row--veg",
        !isLast && "mem-meal-row--divider"
      )}
    >
      <span className={cn("mem-meal-row__check", active && "mem-pop-c")} aria-hidden>
        {active && <Check size={10} strokeWidth={3} />}
      </span>
      <span className="mem-meal-row__text">
        <span className="mem-meal-row__label" style={display()}>
          {label}
        </span>
        {description ? (
          <span className="mem-meal-row__detail" style={sans()}>
            {description}
          </span>
        ) : null}
      </span>
      {isVegetarian && (
        <span className="mem-meal-row__veg-tag" aria-label="Vegetariano">
          <Leaf className="mem-meal-row__veg-tag-icon" aria-hidden strokeWidth={1.5} />
          Veg
        </span>
      )}
    </button>
  );
}

function MemMealCoursePicker({
  course,
  courseIndex,
  catalog,
  value,
  onChange,
  disabled,
  diets,
}: {
  course: MenuCourse;
  courseIndex: number;
  catalog: WeddingMenuCatalog;
  value: CourseSelection | null;
  onChange: (v: CourseSelection) => void;
  disabled?: boolean;
  diets?: MenuDiet[];
}) {
  const options = getCourseOptions(catalog, course, diets);

  return (
    <div
      className="mem-meal-course"
      style={{ ["--meal-course-i" as string]: courseIndex }}
    >
      <div className="mem-meal-course__heading">
        <p className="mem-meal-course__title" style={{ ...display(), color: "var(--heading)" }}>
          {MENU_COURSE_LABELS[course]}
        </p>
        <p
          className={cn(
            "mem-meal-course__pick-prompt",
            value && "mem-meal-course__pick-prompt--done"
          )}
          style={sans()}
        >
          {value ? (
            <>
              <Check className="mem-meal-course__pick-prompt-icon" aria-hidden strokeWidth={2.75} />
              <span>1 plato elegido</span>
            </>
          ) : (
            "Elige 1 plato"
          )}
        </p>
      </div>

      <div className="mem-meal-course__list">
        {options.map((opt, i) => (
          <MealOptionRow
            key={selectionKey(opt)}
            label={opt.label}
            description={opt.description}
            isVegetarian={opt.isVegetarian}
            active={isSameSelection(value, opt)}
            disabled={disabled}
            isLast={i === options.length - 1}
            onClick={() => onChange({ diet: opt.diet, option_index: opt.option_index })}
          />
        ))}
      </div>
    </div>
  );
}

function MemVegetarianQuestion({
  value,
  onChange,
  disabled,
}: {
  value: boolean | null;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <div className="mem-meal-course" style={{ ["--meal-course-i" as string]: 0 }}>
      <p
        className="mb-2 text-[13px]"
        style={{ ...sans(), color: "var(--text)" }}
      >
        ¿Eres vegetariano?
      </p>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChange(true)}
          className="flex w-full items-center justify-center gap-1.5 rounded-full px-3 py-2.5 text-[13px] leading-none transition-all duration-200"
          style={{
            border: `1px solid ${value === true ? "var(--accent)" : "var(--divider)"}`,
            backgroundColor: value === true ? "var(--accent)" : "transparent",
            color: value === true ? "#FBF8F0" : "var(--text-muted)",
            letterSpacing: "0.04em",
            ...sans(),
          }}
        >
          <Leaf size={12} strokeWidth={2.2} aria-hidden style={{ flexShrink: 0, opacity: value === true ? 1 : 0.6 }} />
          <span className="truncate">Sí, vegetariano</span>
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChange(false)}
          className="flex w-full items-center justify-center gap-1.5 rounded-full px-3 py-2.5 text-[13px] leading-none transition-all duration-200"
          style={{
            border: `1px solid ${value === false ? "var(--accent)" : "var(--divider)"}`,
            backgroundColor: value === false ? "var(--accent)" : "transparent",
            color: value === false ? "#FBF8F0" : "var(--text-muted)",
            letterSpacing: "0.04em",
            ...sans(),
          }}
        >
          <Beef size={12} strokeWidth={2.2} aria-hidden style={{ flexShrink: 0, opacity: value === false ? 1 : 0.6 }} />
          <span className="truncate">No, estándar</span>
        </button>
      </div>
    </div>
  );
}

function MemMealFixedCourse({
  course,
  courseIndex,
  catalog,
}: {
  course: MenuCourse;
  courseIndex: number;
  catalog: WeddingMenuCatalog;
}) {
  const label = getMenuOptionLabel(catalog, "vegetarian_fixed", course, 1);
  const description = getMenuOptionDescription(catalog, "vegetarian_fixed", course, 1);

  return (
    <div className="mem-meal-course" style={{ ["--meal-course-i" as string]: courseIndex }}>
      <div className="mem-meal-course__heading">
        <p className="mem-meal-course__title" style={{ ...display(), color: "var(--heading)" }}>
          {MENU_COURSE_LABELS[course]}
        </p>
        <p className="mem-meal-course__pick-prompt mem-meal-course__pick-prompt--done" style={sans()}>
          <Leaf className="mem-meal-course__pick-prompt-icon" aria-hidden strokeWidth={2.75} />
          <span>Menú fijo</span>
        </p>
      </div>
      <div className="mem-meal-course__list">
        <div
          className="mem-meal-row mem-meal-row--active"
          style={{ cursor: "default", pointerEvents: "none" }}
        >
          <span className="mem-meal-row__check mem-pop-c" aria-hidden>
            <Check size={10} strokeWidth={3} />
          </span>
          <span className="mem-meal-row__text">
            <span className="mem-meal-row__label" style={display()}>
              {label}
            </span>
            {description ? (
              <span className="mem-meal-row__detail" style={sans()}>
                {description}
              </span>
            ) : null}
          </span>
        </div>
      </div>
    </div>
  );
}

export function MemAttendeeMealForm({
  title,
  catalog,
  state,
  onChange,
  disabled,
}: {
  title: string;
  catalog: WeddingMenuCatalog;
  state: AttendeeMealState;
  onChange: (patch: Partial<AttendeeMealState>) => void;
  disabled?: boolean;
}) {
  const completedCourses = MENU_COURSES.filter((c) => getCourseSelection(state, c) !== null).length;

  function handleVegetarianChange(isVegetarian: boolean) {
    onChange(
      isVegetarian
        ? {
            isVegetarian: true,
            entrada: fixedVegetarianSelection(),
            principal: fixedVegetarianSelection(),
            postre: null,
          }
        : {
            isVegetarian: false,
            entrada: null,
            principal: null,
            postre: null,
          }
    );
  }

  return (
    <div className="mem-meal-card">
      <div className="mem-meal-card__header">
        <p className="mem-meal-card__name" style={{ ...display(), color: "var(--heading)" }}>
          {title}
        </p>
        <div
          className="mem-meal-card__progress"
          aria-label={`${completedCourses} de 3 platos elegidos`}
        >
          {MENU_COURSES.map((c) => (
            <span
              key={c}
              className={cn(
                "mem-meal-card__progress-dot",
                getCourseSelection(state, c) !== null && "mem-meal-card__progress-dot--done"
              )}
            />
          ))}
        </div>
      </div>

      <div className="mem-meal-card__menu">
        <MemVegetarianQuestion
          value={state.isVegetarian}
          onChange={handleVegetarianChange}
          disabled={disabled}
        />

        {state.isVegetarian === true && (
          <>
            <div className="mem-meal-course-divider" aria-hidden>
              <span>✦</span>
            </div>
            <MemMealFixedCourse course="entrada" courseIndex={1} catalog={catalog} />
            <div className="mem-meal-course-divider" aria-hidden>
              <span>✦</span>
            </div>
            <MemMealFixedCourse course="principal" courseIndex={2} catalog={catalog} />
            <div className="mem-meal-course-divider" aria-hidden>
              <span>✦</span>
            </div>
            <MemMealCoursePicker
              course="postre"
              courseIndex={3}
              catalog={catalog}
              value={state.postre}
              disabled={disabled}
              diets={STANDARD_ONLY_DIETS}
              onChange={(v) => onChange({ postre: v })}
            />
          </>
        )}

        {state.isVegetarian === false &&
          MENU_COURSES.map((course, i) => (
            <div key={course}>
              <div className="mem-meal-course-divider" aria-hidden>
                <span>✦</span>
              </div>
              <MemMealCoursePicker
                course={course}
                courseIndex={i + 1}
                catalog={catalog}
                value={getCourseSelection(state, course)}
                disabled={disabled}
                diets={STANDARD_ONLY_DIETS}
                onChange={(v) => onChange({ [course]: v })}
              />
            </div>
          ))}
      </div>
    </div>
  );
}

export function MemMealOrderReview({
  entries,
  reviewTitle = "Resumen de tu pedido",
  reviewSubtitle,
  showPersonHeaders,
}: {
  entries: Array<{
    title: string;
    state: AttendeeMealState;
    catalog: WeddingMenuCatalog;
  }>;
  reviewTitle?: string;
  reviewSubtitle?: string;
  showPersonHeaders?: boolean;
}) {
  const visible = entries.filter((e) => e.state.entrada || e.state.principal || e.state.postre);
  if (visible.length === 0) return null;

  const hidePersonHeaders =
    showPersonHeaders === false ||
    (showPersonHeaders === undefined &&
      visible.length === 1 &&
      visible[0].title === "Tu pedido");

  return (
    <div className="mem-meal-review">
      <p className="mem-meal-review__title" style={{ ...display(), color: "var(--heading)" }}>
        {reviewTitle}
      </p>
      {reviewSubtitle && (
        <p
          className="mem-meal-review__subtitle -mt-2 mb-3 text-center text-[12px] tracking-[0.18em] uppercase"
          style={{ ...sans(), color: "var(--text-muted)" }}
        >
          {reviewSubtitle}
        </p>
      )}
      <div className="space-y-3">
        {visible.map((entry) => {
          const complete = isAttendeeMealComplete(entry.state);

          return (
            <div key={entry.title} className="mem-meal-review__person">
              {!hidePersonHeaders && (
                <p
                  className="mem-meal-review__person-name"
                  style={{
                    ...display(),
                    color: "var(--heading)",
                  }}
                >
                  {entry.title}
                </p>
              )}
              <ul className="mem-meal-review__list">
                {MENU_COURSES.map((course) => {
                  const sel = getCourseSelection(entry.state, course);
                  const label = sel
                    ? getMenuOptionLabel(entry.catalog, sel.diet, course, sel.option_index)
                    : null;
                  const description =
                    sel && course === "principal"
                      ? getMenuOptionDescription(
                          entry.catalog,
                          sel.diet,
                          course,
                          sel.option_index
                        )
                      : null;

                  return (
                    <li key={course} className="mem-meal-review__item" style={{ ...sans() }}>
                      <span className="mem-meal-review__course">{MENU_COURSE_LABELS[course]}</span>
                      <div className="mem-meal-review__choice-wrap">
                        <div className="mem-meal-review__choice-line">
                          <span
                            className={cn(
                              "mem-meal-review__choice",
                              !label && "mem-meal-review__choice--pending"
                            )}
                            style={display()}
                          >
                            {label ?? "Pendiente"}
                          </span>
                          {sel ? <MemMealReviewDietChip diet={sel.diet} /> : null}
                        </div>
                        {description ? (
                          <span className="mem-meal-review__choice-detail">{description}</span>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
              {!complete && (
                <p
                  className="mem-meal-review__hint"
                  style={{ ...sans(), color: "var(--text-muted)" }}
                >
                  Completa las tres selecciones para confirmar.
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
