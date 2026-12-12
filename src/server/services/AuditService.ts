import type { AuditFilter, Repositories } from "../repositories";

/** Consulta del rastro de auditoría (solo lectura; lo escriben los triggers). */
export class AuditService {
  constructor(private readonly repos: Repositories) {}

  /** Historial, actividad de un usuario, anulaciones (withReason) o cambios de una entidad. */
  list(filter: AuditFilter = {}) {
    return this.repos.audit.list(filter);
  }

  /** Cuadre: ventas pagadas cuyo pago aprobado no coincide con el total. Debe salir vacío. */
  reconciliation() {
    return this.repos.audit.reconciliationGaps();
  }
}
