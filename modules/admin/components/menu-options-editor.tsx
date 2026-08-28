"use client";

import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { upsertMenuOptionsAction } from "@/modules/admin/actions/menu-options";
import {
  MENU_COURSE_LABELS,
  MENU_COURSES,
  type MenuCourse,
  type MenuDiet,
  type WeddingMenuCatalog,
} from "@/lib/menu/types";

function catalogToPayload(catalog: WeddingMenuCatalog) {
  const diets: MenuDiet[] = ["standard", "vegetarian"];
  const twoOptionRows = MENU_COURSES.flatMap((course) =>
    diets.flatMap((diet) => {
      // Postre: un solo menú para todos (sin variante vegetariana).
      if (course === "postre" && diet === "vegetarian") return [];
      return ([1, 2] as const).map((option_index) => {
        const idx = option_index === 1 ? 0 : 1;
        const description =
          course === "principal"
            ? catalog.principalDescriptions?.[diet]?.[idx]?.trim() ?? ""
            : "";
        return {
          course,
          diet,
          option_index,
          label: catalog[diet][course][idx] ?? "",
          description: description || undefined,
        };
      });
    })
  );

  // El plato fijo vegetariano es OPCIONAL: solo se envía si tiene nombre. Si va
  // vacío no se incluye, para no bloquear el guardado del resto del menú
  // (la acción exige nombre no vacío en cada fila que llega).
  const fixedVegetarianRows = (["entrada", "principal"] as const)
    .map((course) => {
      const label = catalog.vegetarian_fixed[course][0]?.trim() ?? "";
      const description =
        course === "principal"
          ? catalog.principalDescriptions?.vegetarian_fixed?.[0]?.trim() ?? ""
          : "";
      return {
        course,
        diet: "vegetarian_fixed" as MenuDiet,
        option_index: 1 as const,
        label,
        description: description || undefined,
      };
    })
    .filter((row) => row.label.length > 0);

  return [...twoOptionRows, ...fixedVegetarianRows];
}

export function MenuOptionsEditor({
  initialCatalog,
  weddingEventId,
}: {
  initialCatalog: WeddingMenuCatalog;
  weddingEventId: string;
}) {
  const [catalog, setCatalog] = useState(initialCatalog);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function updateLabel(diet: MenuDiet, course: MenuCourse, optionIndex: 0 | 1, value: string) {
    setCatalog((prev) => {
      const next = { ...prev, [diet]: { ...prev[diet], [course]: [...prev[diet][course]] as [string, string] } };
      next[diet][course][optionIndex] = value;
      return next;
    });
  }

  function updatePrincipalDescription(diet: MenuDiet, optionIndex: 0 | 1, value: string) {
    setCatalog((prev) => {
      const next = {
        ...prev,
        principalDescriptions: {
          ...prev.principalDescriptions,
          [diet]: [...prev.principalDescriptions[diet]] as [string, string],
        },
      };
      next.principalDescriptions[diet][optionIndex] = value;
      return next;
    });
  }

  function handleSave() {
    setError(null);
    const fd = new FormData();
    fd.set("wedding_event_id", weddingEventId);
    fd.set("options", JSON.stringify(catalogToPayload(catalog)));

    startTransition(async () => {
      const res = await upsertMenuOptionsAction(fd);
      if (res && "error" in res) {
        setError(res.error);
        toast.error(res.error);
        return;
      }
      toast.success("Menú del banquete guardado.");
    });
  }

  return (
    <div className="space-y-6">
      {MENU_COURSES.map((course) => (
        <div key={course} className="rounded-xl border border-neutral-200 bg-neutral-50/60 p-4 space-y-4">
          <h4 className="text-sm font-semibold text-neutral-800">{MENU_COURSE_LABELS[course]}</h4>
          {course === "postre" ? (
            <p className="text-xs text-neutral-500">
              El postre es el mismo para todos los invitados (incluidos vegetarianos).
            </p>
          ) : null}
          <div className={cn("grid gap-4", course === "postre" ? "" : "sm:grid-cols-2")}>
            <div className="space-y-3 rounded-lg border border-neutral-200 bg-white p-3">
              <p className="text-xs font-medium uppercase tracking-wide text-neutral-500">
                {course === "postre" ? "Opciones de postre" : "Menú estándar"}
              </p>
              {([0, 1] as const).map((idx) => (
                <div key={idx} className="space-y-2">
                  <div>
                    <Label htmlFor={`menu-${course}-standard-${idx}`}>Opción {idx + 1}</Label>
                    <Input
                      id={`menu-${course}-standard-${idx}`}
                      value={catalog.standard[course][idx]}
                      onChange={(e) => updateLabel("standard", course, idx, e.target.value)}
                      disabled={isPending}
                      className="mt-1"
                    />
                  </div>
                  {course === "principal" && (
                    <div>
                      <Label htmlFor={`menu-${course}-standard-${idx}-detail`}>Detalle (opcional)</Label>
                      <Input
                        id={`menu-${course}-standard-${idx}-detail`}
                        value={catalog.principalDescriptions.standard[idx]}
                        onChange={(e) => updatePrincipalDescription("standard", idx, e.target.value)}
                        placeholder="Ej. Con puré trufado y vegetales asados"
                        disabled={isPending}
                        className="mt-1"
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>
            {course !== "postre" ? (
              <div className="space-y-3 rounded-lg border border-neutral-200 bg-white p-3">
                <p className="text-xs font-medium uppercase tracking-wide text-neutral-500">
                  Menú fijo vegetariano
                </p>
                <div className="space-y-2">
                  <div>
                    <Label htmlFor={`menu-${course}-vegetarian_fixed-0`}>Plato único</Label>
                    <Input
                      id={`menu-${course}-vegetarian_fixed-0`}
                      value={catalog.vegetarian_fixed[course][0]}
                      onChange={(e) => updateLabel("vegetarian_fixed", course, 0, e.target.value)}
                      disabled={isPending}
                      className="mt-1"
                    />
                  </div>
                  {course === "principal" && (
                    <div>
                      <Label htmlFor={`menu-${course}-vegetarian_fixed-0-detail`}>Detalle (opcional)</Label>
                      <Input
                        id={`menu-${course}-vegetarian_fixed-0-detail`}
                        value={catalog.principalDescriptions.vegetarian_fixed[0]}
                        onChange={(e) => updatePrincipalDescription("vegetarian_fixed", 0, e.target.value)}
                        placeholder="Ej. Con vegetales de temporada y hierbas frescas"
                        disabled={isPending}
                        className="mt-1"
                      />
                    </div>
                  )}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      ))}

      {error && <p className="text-sm text-red-600">{error}</p>}

      <Button type="button" onClick={handleSave} disabled={isPending}>
        {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Guardar menú del banquete"}
      </Button>
    </div>
  );
}
