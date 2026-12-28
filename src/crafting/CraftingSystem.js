import { RECIPES, SMELTING_RECIPES } from './RecipeRegistry.js';
import { ItemRegistry } from '../inventory/ItemRegistry.js';

function trimGrid(grid, size) {
  let minR = size, maxR = -1, minC = size, maxC = -1;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const slot = grid[r * size + c];
      if (slot && slot.id && slot.count > 0) {
        if (r < minR) minR = r;
        if (r > maxR) maxR = r;
        if (c < minC) minC = c;
        if (c > maxC) maxC = c;
      }
    }
  }
  if (maxR < 0) return { rows: 0, cols: 0, mat: [], counts: new Map() };
  const mat = [];
  const counts = new Map();
  for (let r = minR; r <= maxR; r++) {
    const row = [];
    for (let c = minC; c <= maxC; c++) {
      const slot = grid[r * size + c];
      const id = slot && slot.count > 0 ? slot.id : 0;
      row.push(id);
      if (id) counts.set(id, (counts.get(id) || 0) + 1);
    }
    mat.push(row);
  }
  return { rows: mat.length, cols: mat[0].length, mat, counts };
}

function matchPattern(mat, pattern, mirror = false) {
  if (mat.length !== pattern.length) return false;
  const cols = pattern[0].length;
  if (mat[0].length !== cols) return false;
  for (let r = 0; r < mat.length; r++) {
    for (let c = 0; c < cols; c++) {
      const pc = mirror ? cols - 1 - c : c;
      if (mat[r][c] !== pattern[r][pc]) return false;
    }
  }
  return true;
}

export class CraftingSystem {
  matchGrid(grid, size) {
    const trimmed = trimGrid(grid, size);
    if (trimmed.rows === 0) return null;

    for (const recipe of RECIPES) {
      if (recipe.shapeless) {
        const req = new Map();
        for (const ing of recipe.ingredients) {
          req.set(ing.id, (req.get(ing.id) || 0) + ing.count);
        }
        if (req.size !== trimmed.counts.size) continue;
        let ok = true;
        for (const [id, need] of req.entries()) {
          if (trimmed.counts.get(id) !== need) {
            ok = false;
            break;
          }
        }
        if (ok) return recipe;
      } else if (recipe.pattern) {
        if (
          matchPattern(trimmed.mat, recipe.pattern, false) ||
          matchPattern(trimmed.mat, recipe.pattern, true)
        ) {
          return recipe;
        }
      }
    }
    return null;
  }

  consumeIngredients(grid) {
    for (let i = 0; i < grid.length; i++) {
      const s = grid[i];
      if (s && s.count > 0) {
        s.count -= 1;
        if (s.count <= 0) grid[i] = null;
      }
    }
  }

  // Helper list of recipes craftable from player inventory (for quick-craft book!)
  getRecipeIngredients(recipe) {
    if (recipe.shapeless) return recipe.ingredients;
    const map = new Map();
    for (const row of recipe.pattern) {
      for (const id of row) {
        if (id) map.set(id, (map.get(id) || 0) + 1);
      }
    }
    return Array.from(map.entries()).map(([id, count]) => ({ id, count }));
  }

  canCraftFromInventory(recipe, inventory, is3x3) {
    if (!is3x3 && recipe.pattern) {
      if (recipe.pattern.length > 2 || recipe.pattern[0].length > 2) return false;
    }
    for (const ing of this.getRecipeIngredients(recipe)) {
      if (inventory.countItem(ing.id) < ing.count) return false;
    }
    return true;
  }

  craftFromInventory(recipe, inventory, is3x3) {
    if (!this.canCraftFromInventory(recipe, inventory, is3x3)) return false;
    if (!inventory.canFitItem(recipe.output.id, recipe.output.count)) return false;
    for (const ing of this.getRecipeIngredients(recipe)) {
      inventory.consumeItem(ing.id, ing.count);
    }
    inventory.addItem(recipe.output.id, recipe.output.count);
    return true;
  }

  // Furnace ticking
  tickFurnaces(furnacesMap, dt) {
    const SMELT_TIME = 4.0;
    for (const f of furnacesMap.values()) {
      if (f.burnLeft > 0) {
        f.burnLeft = Math.max(0, f.burnLeft - dt);
      }
      const outId = f.input ? SMELTING_RECIPES.get(f.input.id) : null;
      const canOut = outId && (!f.output || (f.output.id === outId && f.output.count < ItemRegistry.getStackSize(outId)));

      if (!canOut) {
        f.progress = 0;
        continue;
      }

      if (f.burnLeft <= 0 && f.fuel && f.fuel.count > 0) {
        const fuelItem = ItemRegistry.get(f.fuel.id);
        if (fuelItem && fuelItem.fuelTime > 0) {
          f.burnLeft = fuelItem.fuelTime;
          f.burnMax = fuelItem.fuelTime;
          f.fuel.count -= 1;
          if (f.fuel.count <= 0) f.fuel = null;
        }
      }

      if (f.burnLeft > 0) {
        f.progress += dt / SMELT_TIME;
        if (f.progress >= 1) {
          f.progress = 0;
          f.input.count -= 1;
          if (f.input.count <= 0) f.input = null;
          if (f.output) f.output.count += 1;
          else f.output = { id: outId, count: 1 };
        }
      } else {
        f.progress = Math.max(0, f.progress - dt * 0.5);
      }
    }
  }
}
