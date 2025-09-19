import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { B2bCreditHistoryType } from "../../../modules/b2b-credit/models/credit-history";
import B2bCreditService from "../../../modules/b2b-credit/service";

export type B2BGetCreditHistoryRequestType = {
    company_id: string;
    current_page?: number;
    page_size?: number;
}

export type B2BPostCreditHistoryRequestType = {
    company_id: string;
    amount: number;
    type: "increase" | "decrease"
    description?: string;
}

export type B2BPostCreditHistoryResponseType = {
    success: boolean;
    error?: string;
}

/**
 * Handles GET requests to retrieve the credit history for a specific company.
 *
 * @param req - The MedusaRequest object containing the request parameters, including `company_id`.
 * @param res - The MedusaResponse object used to return an array of `B2bCreditHistoryType` objects.
 *
 * @remarks
 * This endpoint resolves the `company_credit` service from the request scope and uses it to fetch
 * the credit history for the provided `company_id`. The resulting credit history is returned as a JSON response.
 *
 * @example
 * // Example request
 * GET /admin/b2b-credit-history/:company_id
 *
 * // Example response
 * [
 *   {
 *     "id": "ch_01",
 *     "company_id": "comp_01",
 *     "amount": 1000,
 *     "type": "credit",
 *     "created_at": "2024-06-01T12:00:00Z"
 *   }
 * ]
 */
export async function GET(
  req: MedusaRequest<B2BGetCreditHistoryRequestType>,
  res: MedusaResponse<B2bCreditHistoryType[]>
) {
  const b2bCreditService: B2bCreditService = req.scope.resolve("company_credit");

  const {
    company_id,
    current_page = 1,
    page_size = 10,
  } = req.query as Partial<B2BGetCreditHistoryRequestType>;

  const creditHistory = await b2bCreditService.getCreditHistory(company_id!, current_page, page_size);

  res.json(creditHistory);
}

/**
 * Handles POST requests to add a new credit history entry for a company.
 *
 * @param req - The MedusaRequest object containing the request body with `company_id`, `balance`, and `description`.
 * @param res - The MedusaResponse object used to return the result of the operation.
 *
 * @remarks
 * This endpoint first checks if the `balance` is positive, indicating a credit usage, and verifies if the company
 * has enough available credit. If the balance is sufficient, or if the balance is negative (indicating a credit return),
 * it adds a new credit history entry. The response indicates whether the operation was successful or not.
 *
 * @example
 * // Example request body
 * {
 *   "company_id": "comp_01",
 *   "balance": 500,
 *   "description": "Purchase order #1234"
 * }
 *
 * // Example response
 * {
 *   "success": true
 * }
 */
export async function POST(
  req: MedusaRequest<B2BPostCreditHistoryRequestType>,
  res: MedusaResponse<B2BPostCreditHistoryResponseType>
) {
  const b2bCreditService: B2bCreditService = req.scope.resolve("company_credit");

  const { company_id, amount, description, type } = req.body;

  // First check if the amount is positive which means it is going to use the available credit
  // Then we check if the account has enough balance to cover it
  if (type === "decrease") {
    const currentBalance = await b2bCreditService.getAvailableCompanyCredit(company_id);
    if (currentBalance < amount) {
      return res.json({ success: false, error: `Insufficient balance to cover the credit. Current balance is ${currentBalance}.` });
    }
    const result = await b2bCreditService.addCreditHistory(
      company_id,
      amount * -1, // Decrease the balance
      description
    );

    if (result) {
      return res.json({ success: true });
    }
    return res.json({ success: false, error: "Failed to add credit history entry." });
  } else {
    const result = await b2bCreditService.addCreditHistory(
      company_id,
      amount,
      description
    );

    if (result) {
      return res.json({ success: true });
    }
    return res.json({ success: false, error: "Failed to add credit history entry." });
  }
}
