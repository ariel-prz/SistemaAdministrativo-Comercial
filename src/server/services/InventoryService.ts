import { InsufficientStockError, NotFoundError, Supply } from "@/domain";
import type { Repositories, SupplyInput, UnitOfWork } from "../repositories";

/** Insumos, ingresos de mercadería, ajustes e historial. */
export class InventoryService {
  constructor(
    private readonly repos: Repositories,
    private readonly uow: UnitOfWork,
  ) {}

  list(onlyActive = false) {
    return this.repos.supplies.list({ onlyActive });
  }

  lowStock() {
    return this.repos.supplies.list({ onlyActive: true, onlyLow: true });
  }

  async get(id: number): Promise<Supply> {
    const supply = await this.repos.supplies.findById(id);
    if (!supply) throw new NotFoundError("Insumo", id);
    return supply;
  }

  async create(input: SupplyInput, userId: number): Promise<Supply> {
    return this.uow.run(async (tx) => {
      const supply = await tx.supplies.create({ ...input, stockQty: 0 });
      const initial = input.stockQty ?? 0;
      if (initial > 0) {
        await tx.supplies.increment(supply.id, initial);
        await tx.stockMovements.addMany([
          { supplyId: supply.id, type: "ingreso", qty: initial, userId, note: "Stock inicial" },
        ]);
      }
      return (await tx.supplies.findById(supply.id))!;
    });
  }

  async update(id: number, input: Partial<Omit<SupplyInput, "stockQty">> & { active?: boolean }) {
    await this.get(id);
    return this.uow.run(async (tx) => (await tx.supplies.update(id, input))!);
  }

  /** Ingreso de mercadería: suma stock y deja el movimiento, en una transacción. */
  async registerEntry(supplyId: number, qty: number, userId: number, note?: string): Promise<Supply> {
    await this.get(supplyId);
    return this.uow.run(async (tx) => {
      await tx.supplies.increment(supplyId, qty);
      await tx.stockMovements.addMany([{ supplyId, type: "ingreso", qty, userId, note: note ?? null }]);
      return (await tx.supplies.findById(supplyId))!;
    });
  }

  /** Ajuste manual con motivo (merma, conteo). Un ajuste negativo nunca deja stock bajo 0. */
  async adjust(supplyId: number, delta: number, userId: number, note: string): Promise<Supply> {
    const supply = await this.get(supplyId);
    return this.uow.run(async (tx) => {
      if (delta > 0) {
        await tx.supplies.increment(supplyId, delta);
      } else if (!(await tx.supplies.decrement(supplyId, -delta))) {
        const current = (await tx.supplies.findById(supplyId))!;
        throw new InsufficientStockError([
          { supplyId, name: supply.name, required: -delta, available: current.stockQty },
        ]);
      }
      await tx.stockMovements.addMany([{ supplyId, type: "ajuste", qty: delta, userId, note }]);
      return (await tx.supplies.findById(supplyId))!;
    }, { reason: note });
  }

  async history(supplyId: number, limit = 100) {
    await this.get(supplyId);
    return this.repos.stockMovements.listBySupply(supplyId, limit);
  }
}
