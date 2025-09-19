import { B2bCreditHistory, B2bCreditHistoryType } from "./models/credit-history"
import { Context } from "@medusajs/framework/types"
import { EntityManager } from "@mikro-orm/knex"
import { InjectManager, MedusaContext, MedusaService } from "@medusajs/framework/utils"

export type B2bCreditType = {
  company_id: string
  company_name: string
  available_balance: number
}

export type ListCompaniesAndTheirBalance = {
  pageTotal: number
  totalCount: number
  companies: B2bCreditType[]
}

/**
 * Service for managing B2B company credit, including credit balance calculations,
 * company information retrieval, credit history management, and company-customer associations.
 *
 * Provides methods to:
 * - Calculate available credit for a company.
 * - Retrieve company names by ID.
 * - List companies and their available balances with optional filtering and pagination.
 * - Retrieve paginated credit history for a company.
 * - Add new credit history entries with balance checks.
 * - Retrieve the company ID associated with a given customer, ensuring a one-to-one relationship.
 *
 * @class B2bCreditService
 * @extends MedusaService
 */
class B2bCreditService extends MedusaService({
  B2bCreditHistory
}) {
  /**
   * Calculates the available credit for a company.
   * 
   * Positive values are registered in credit_limit when the balance is added (credit is paid back),
   * and negative values are stored when the balance is used (credit is consumed).
   * 
   * The available credit is calculated as: credit_limit - utilized_balance,
   * where utilized_balance is the sum of all balance entries (negative for usage, positive for restoration).
   *
   * @param companyId The company_id to filter by.
   * @param sharedContext Optional Medusa context.
   * @returns The available credit for the given company_id.
   */
  @InjectManager()
  async getAvailableCompanyCredit(
    companyId: string,
    @MedusaContext() sharedContext?: Context<EntityManager>
  ): Promise<number> {
    // Calculate the available credit as the sum of all balance entries for the company.
    // Positive values mean credit was used, negative means credit was restored.
    const balanceRows = await sharedContext!.manager!.execute(
      `SELECT COALESCE(SUM(balance), 0) AS total FROM company_credit_history WHERE company_id = ? AND deleted_at IS NULL`,
      [companyId]
    )
    return Number(balanceRows?.[0]?.total ?? 0)
  }

  /**
   * Retrieves the company name for a given company ID.
   * @param companyId The ID of the company to retrieve the name for.
   * @param sharedContext Optional Medusa context.
   * @returns The name of the company or null if not found.
   */
  @InjectManager()
  async getCompanyName(
    companyId: string,
    @MedusaContext() sharedContext?: Context<EntityManager>
  ): Promise<string | null> {
    const companyRows = await sharedContext!.manager!.execute(
      `SELECT name FROM company WHERE id = ? AND deleted_at IS NULL`,
      [companyId]
    )
    return companyRows?.[0]?.name ?? null
  }

  /**
   * Lists companies and their available balance.
   * @param ids Optional array of company IDs to filter by.
   * @param name Optional array of company names to filter by.
   * @param currentPage The current page number for pagination.
   * @param pageSize The number of results per page.
   * @returns A promise that resolves to the list of companies and their available balance.
   */
  @InjectManager()
  async listCompaniesAndTheirBalance(
    ids?: string | string[],
    name?: string | string[],
    currentPage?: number,
    pageSize?: number,
    @MedusaContext() sharedContext?: Context<EntityManager>
  ): Promise<ListCompaniesAndTheirBalance> {
    const companiesAndTheirBalance: B2bCreditType[] = []

    // Pagination
    const offset = currentPage && pageSize ? (currentPage - 1) * pageSize : 0
    const limit = pageSize ?? 10

    // Build WHERE clause for filters
    const whereClauses: string[] = []
    const params: (string | number)[] = []

    if (ids) {
      const idsArr = Array.isArray(ids) ? ids : [ids]
      whereClauses.push(`c.id IN (${idsArr.map(() => '?').join(',')})`)
      params.push(...idsArr)
    }

    if (name) {
      const nameArr = Array.isArray(name) ? name : [name]
      whereClauses.push(`c.name IN (${nameArr.map(() => '?').join(',')})`)
      params.push(...nameArr)
    }

    let whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : ''
    if (whereSql) {
      whereSql += ' AND '
    } else {
      whereSql += 'WHERE '
    }
    whereSql += 'deleted_at IS NULL'

    // Get total count
    const countRows = await sharedContext!.manager!.execute(
      `SELECT COUNT(*) AS totalCount FROM company c ${whereSql}`,
      params
    )
    const totalCount = Number(countRows?.[0]?.totalCount ?? 0)

    // Get paginated companies
    const companyRows = await sharedContext!.manager!.execute(
      `
      SELECT c.id as company_id, c.name as company_name
      FROM company c
      ${whereSql}
      ORDER BY c.name
      LIMIT ? OFFSET ?
      `,
      [...params, limit, offset]
    )

    // For each company, calculate available balance
    await Promise.all(companyRows.map(async (row: {
      company_id: string
      company_name: string
    }) => {
      const available_balance = await this.getAvailableCompanyCredit(row.company_id, sharedContext)
      companiesAndTheirBalance.push({
        company_id: row.company_id,
        company_name: row.company_name,
        available_balance
      })
    }))

    return {
      pageTotal: companyRows.length,
      totalCount,
      companies: companiesAndTheirBalance
    }
  }

  /**
   * Retrieves the credit history for a given company ID.
   * @param companyId The ID of the company to retrieve the credit history for.
   * @param current_page The current page number for pagination.
   * @param page_size The number of results per page.
   * @returns A promise that resolves to the credit history of the company.
   */
  async getCreditHistory(
    companyId: string,
    current_page = 1,
    page_size = 10
  ): Promise<B2bCreditHistoryType[]> {
    const [records] = await this.listAndCountB2bCreditHistories(
      {
        company_id: companyId
      },
      {
        take: page_size,
        skip: (current_page - 1) * page_size
      }
    )
    
    return records.map(record => ({
      ...record,
      description: record.description === null ? undefined : record.description,
      created_at: record.created_at === null || record.created_at === undefined ? undefined : (typeof record.created_at === "string" ? record.created_at : record.created_at.toISOString()),
      updated_at: record.updated_at === null || record.updated_at === undefined ? undefined : (typeof record.updated_at === "string" ? record.updated_at : record.updated_at.toISOString()),
      deleted_at: record.deleted_at === null || record.deleted_at === undefined ? undefined : (typeof record.deleted_at === "string" ? record.deleted_at : record.deleted_at.toISOString()),
    }))
  }

  /**
   * Adds a new credit history entry for a company.
   * If the amount is negative (decreasing balance), checks if enough balance is available.
   * @param companyId The ID of the company.
   * @param amount The amount to add (positive to restore, negative to consume).
   * @param description Optional description for the entry.
   * @returns A promise that resolves to true if the entry was added, false otherwise.
   */
  async addCreditHistory(
    companyId: string,
    amount: number,
    description?: string
  ): Promise<boolean> {
    console.log(`Adding credit history for companyId: ${companyId}, amount: ${amount}, description: ${description}`);

    try {
      if (amount < 0) {
        const availableCredit = await this.getAvailableCompanyCredit(companyId);
        if (availableCredit + amount < 0) {
          throw new Error(`Insufficient credit available. Current credit is ${availableCredit}.`);
        }
      } else if (amount === 0) {
        throw new Error(`Invalid amount for a B2B credit transaction. Amount: ${amount}`);
      }

      await this.createB2bCreditHistories({
        company_id: companyId,
        balance: amount,
        description: description ?? null,
      });

      return true;
    } catch (error) {
      console.error(`Error adding credit history: ${error}`);
      return false;
    }
  }

  /**
   * Retrieves the company ID associated with a given customer.
   * Throws an error if the customer is assigned to multiple companies.
   *
   * @param customerId - The ID of the customer to look up.
   * @param sharedContext - Optional Medusa context for database access.
   * @returns The company ID if found, or null if not assigned.
   * @throws Error if the customer is assigned to more than one company.
   */
  @InjectManager()
  async getCustomerCompanyId(
    customerId: string,
    @MedusaContext() sharedContext?: Context<EntityManager>
  ): Promise<string | null> {
    const employees = await sharedContext!.manager!.execute(
      `SELECT employee_id FROM company_employee_customer_customer WHERE customer_id = ? AND deleted_at IS NULL`,
      [customerId]
    )

    // In case customer is asigned to more than one customer we must throw an error
    if (employees.length > 1) {
      console.error(`Customer ${customerId} is assigned to multiple companies.`);
      return null;
    }

    const employeeId = employees?.[0]?.employee_id ?? null
    if (employeeId) {
      const companies = await sharedContext!.manager!.execute(
        `SELECT company_id FROM employee WHERE id = ? AND deleted_at IS NULL`,
        [employeeId]
      )

      if (companies.length === 1) {
        return companies[0].company_id;
      }
    }

    return null;
  }

  /**
   * Get order ID by payment session ID.
   * @param paymentSessionId
   * @param sharedContext
   * @returns order ID or null
   */
  @InjectManager()
  async getOrderIdByPaymentSessionId(
    paymentSessionId: string,
    @MedusaContext() sharedContext?: Context<EntityManager>
  ): Promise<string | null> {
    const orderIds = await sharedContext!.manager!.execute(
      `SELECT order_payment_collection.order_id
        FROM order_payment_collection
        JOIN payment ON payment.payment_collection_id = order_payment_collection.payment_collection_id
        WHERE payment.payment_session_id = ?`,
      [paymentSessionId]
    );

    return orderIds.length > 0 ? orderIds[0].order_id : null;
  }
}

export default B2bCreditService
