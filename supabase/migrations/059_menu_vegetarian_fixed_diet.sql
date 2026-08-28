-- ── 059: dieta "vegetariano fijo" para entrada/principal ─────────────────────
-- El invitado ahora responde "¿eres vegetariano?" antes de elegir menú.
-- Si es vegetariano, entrada y principal usan un único plato fijo configurable
-- por el admin (diet = 'vegetarian_fixed', siempre option_index = 1), distinto
-- de las 2 opciones 'vegetarian' existentes (que quedan sin usar para esos
-- cursos, no se borran). El postre no usa 'vegetarian_fixed': el vegetariano
-- elige entre las 4 opciones existentes (standard + vegetarian).

ALTER TABLE public.wedding_menu_options
  DROP CONSTRAINT IF EXISTS wedding_menu_options_diet_check;
ALTER TABLE public.wedding_menu_options
  ADD CONSTRAINT wedding_menu_options_diet_check
    CHECK (diet IN ('standard', 'vegetarian', 'vegetarian_fixed'));

ALTER TABLE public.guest_meal_choices
  DROP CONSTRAINT IF EXISTS guest_meal_choices_entrada_diet_check,
  DROP CONSTRAINT IF EXISTS guest_meal_choices_principal_diet_check,
  DROP CONSTRAINT IF EXISTS guest_meal_choices_postre_diet_check;

ALTER TABLE public.guest_meal_choices
  ADD CONSTRAINT guest_meal_choices_entrada_diet_check
    CHECK (entrada_diet IN ('standard', 'vegetarian', 'vegetarian_fixed')),
  ADD CONSTRAINT guest_meal_choices_principal_diet_check
    CHECK (principal_diet IN ('standard', 'vegetarian', 'vegetarian_fixed')),
  ADD CONSTRAINT guest_meal_choices_postre_diet_check
    CHECK (postre_diet IN ('standard', 'vegetarian', 'vegetarian_fixed'));
