import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import B2bCreditService from "../../../../../../modules/b2b-credit/service";

type B2BGetBalanceResponseType = {
    balance: number;
    error?: string;
};

/**
 * Handles GET requests to retrieve the available credit balance for the company associated with the authenticated customer.
 *
 * This endpoint expects the request to be authenticated. It uses the authenticated customer's ID to determine their associated company,
 * then fetches and returns the company's available credit balance.
 *
 * @param req - The authenticated Medusa request object, containing the authentication context.
 * @param res - The Medusa response object used to send the JSON response with the company's balance or an error message.
 *
 * @returns Sends a JSON response with the company's available credit balance. If the customer is not authenticated or not associated with a company,
 * returns a 400 status with an appropriate error message.
 *
 * @example
 * // Request: GET /balance
 * // Response: { "balance": 1000 }
 */
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse<B2BGetBalanceResponseType>
) {
    const customerId = req.auth_context?.actor_id
    if (!customerId) {
        return res.status(400).json({ balance: 0, error: "Missing customer id" })
    }

    const b2bCreditService: B2bCreditService = req.scope.resolve("company_credit")
    const companyId = await b2bCreditService.getCustomerCompanyId(customerId)

    if (!companyId) {
        return res.status(400).json({ balance: 0, error: "Customer is not associated with a company" })
    }

    const balance = await b2bCreditService.getAvailableCompanyCredit(companyId)
    return res.json({ balance })
}
