export type MenuCourse = "entrada" | "principal" | "postre";
export type MenuDiet = "standard" | "vegetarian" | "vegetarian_fixed";
export type MenuOptionIndex = 1 | 2;

export interface WeddingMenuOptionRow {
  id: string;
  course: MenuCourse;
  diet: MenuDiet;
  option_index: MenuOptionIndex;
  label: string;
  description?: string | null;
}

export interface MenuOptionsByDiet {
  entrada: [string, string];
  principal: [string, string];
  postre: [string, string];
}

export interface WeddingMenuCatalog {
  standard: MenuOptionsByDiet;
  vegetarian: MenuOptionsByDiet;
  vegetarian_fixed: MenuOptionsByDiet;
  principalDescriptions: {
    standard: [string, string];
    vegetarian: [string, string];
    vegetarian_fixed: [string, string];
  };
}

export interface CourseSelection {
  diet: MenuDiet;
  option_index: MenuOptionIndex;
}

export interface GuestMealChoiceInput {
  attendee_slot: number;
  is_vegetarian: boolean;
  entrada_diet: MenuDiet;
  entrada_option: MenuOptionIndex;
  principal_diet: MenuDiet;
  principal_option: MenuOptionIndex;
  postre_diet: MenuDiet;
  postre_option: MenuOptionIndex;
}

export interface GuestMealChoiceRow {
  id: string;
  guest_id: string;
  wedding_event_id?: string;
  attendee_slot: number;
  is_vegetarian: boolean;
  entrada_diet: MenuDiet;
  entrada_option: MenuOptionIndex;
  principal_diet: MenuDiet;
  principal_option: MenuOptionIndex;
  postre_diet: MenuDiet;
  postre_option: MenuOptionIndex;
}

export interface MenuCourseOption {
  diet: MenuDiet;
  option_index: MenuOptionIndex;
  label: string;
  description?: string;
  isVegetarian: boolean;
}

export const MENU_COURSES: MenuCourse[] = ["entrada", "principal", "postre"];

export const MENU_DIETS: MenuDiet[] = ["standard", "vegetarian"];

export const MENU_COURSE_LABELS: Record<MenuCourse, string> = {
  entrada: "Entrada",
  principal: "Principal",
  postre: "Postre",
};

export const MENU_DIET_LABELS: Record<MenuDiet, string> = {
  standard: "Clásico",
  vegetarian: "Vegetariano",
  vegetarian_fixed: "Vegetariano",
};

export function emptyMenuCatalog(): WeddingMenuCatalog {
  return {
    standard: { entrada: ["", ""], principal: ["", ""], postre: ["", ""] },
    vegetarian: { entrada: ["", ""], principal: ["", ""], postre: ["", ""] },
    vegetarian_fixed: { entrada: ["", ""], principal: ["", ""], postre: ["", ""] },
    principalDescriptions: {
      standard: ["", ""],
      vegetarian: ["", ""],
      vegetarian_fixed: ["", ""],
    },
  };
}

export function deriveIsVegetarianFromMealChoice(choice: {
  principal_diet: MenuDiet;
}): boolean {
  return choice.principal_diet === "vegetarian_fixed";
}
