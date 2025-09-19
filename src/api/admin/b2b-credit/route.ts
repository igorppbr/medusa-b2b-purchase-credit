import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import B2bCreditService, { ListCompaniesAndTheirBalance } from "../../../modules/b2b-credit/service";

export type AdminApiGetB2bCreditRequest = {
  company_id?: string;
  company_name?: string;
  current_page?: number;
  page_size?: number;
}

/**
 * Handles GET requests to retrieve a paginated list of companies and their credit information.
 *
 * @param req - The MedusaRequest object containing optional filters such as `company_id`, `company_name`, `currentPage`, and `pageSize`.
 * @param res - The MedusaResponse object used to return the list of companies and their balances.
 * @returns A JSON response containing the list of companies and their credit balances.
 *
 * @example
 * // Example request body:
 * {
 *   "company_id": "comp_123",
 *   "company_name": "Acme Corp",
 *   "current_page": 2,
 *   "page_size": 20
 * }
 */
export async function GET(
  req: MedusaRequest<AdminApiGetB2bCreditRequest>,
  res: MedusaResponse<ListCompaniesAndTheirBalance>
) {
  // Get query string params from req.query
  const {
    company_id,
    company_name,
    current_page = 1,
    page_size = 10,
  } = req.query as Partial<AdminApiGetB2bCreditRequest>;

  const b2bCreditService: B2bCreditService = req.scope.resolve("company_credit");

  const result = await b2bCreditService.listCompaniesAndTheirBalance(
    company_id,
    company_name,
    current_page,
    page_size
  );

  res.json(result);
}
