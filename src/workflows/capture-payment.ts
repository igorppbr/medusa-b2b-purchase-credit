import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import { B2B_CREDIT_MODULE } from "../modules/b2b-credit";
import B2bCreditModuleService from "../modules/b2b-credit/service";
import { Modules } from "@medusajs/utils";

export type B2bCreditCapturePaymentRequest = {
    amount: number
    payment_session_id: string
}

export type B2bCreditCapturePaymentResponse = {
    result: boolean
    requested_amount: number
    available_balance: number
    company_id?: string
}

/**
 * Step for capturing a payment using B2B company credit.
 *
 * This step checks if the specified customer (via their company) has enough available credit to capture a payment
 * for the requested amount. It retrieves the company's available credit balance using the
 * B2B credit module service and determines if the payment can proceed.
 *
 * @step b2b-credit-capture-payment-step
 * @param input - The payment capture request containing the customer ID, amount, and order ID.
 * @param input.customer_id - The unique identifier of the customer requesting the capture.
 * @param input.amount - The amount to be captured against the company's available credit.
 * @param input.order_id - The unique identifier of the order for which payment is being captured.
 * @param context.container - The dependency injection container used to resolve services.
 * @returns A StepResponse containing the capture status, the requested amount, the available balance, and the order ID.
 * @throws Will return a failed status if an error occurs while retrieving the available credit or capturing payment.
 */
const capturePaymentStep = createStep(
  "b2b-credit-capture-payment-step",
  async (
    input: B2bCreditCapturePaymentRequest,
    { container }
  ): Promise<StepResponse<B2bCreditCapturePaymentResponse>> => {
    try {
        const b2bCreditService: B2bCreditModuleService = container.resolve(B2B_CREDIT_MODULE);

        const paymentSessionId = input.payment_session_id;
        const orderId = await b2bCreditService.getOrderIdByPaymentSessionId(paymentSessionId);
        if (!orderId) {
            throw new Error("Order ID not found");
        }

        const orderService = container.resolve(Modules.ORDER);
        const order = await orderService.retrieveOrder(orderId);
        if (!order) {
            throw new Error("Order not found");
        }

        const customerId = order.customer_id;
        if (!customerId) {
            throw new Error("Customer ID is required to capture payment");
        }

        const companyId: string | null = await b2bCreditService.getCustomerCompanyId(customerId);
        if (!companyId) {
            return new StepResponse({
                result: false,
                requested_amount: input.amount,
                available_balance: 0
            });
        }

        const availableBalance: number = await b2bCreditService.getAvailableCompanyCredit(companyId);
        const canProceed = availableBalance >= input.amount;

        if (!canProceed) {
            return new StepResponse({
                result: canProceed,
                requested_amount: input.amount,
                available_balance: availableBalance,
                order_id: orderId,
                company_id: companyId
            });
        }

        const captureResult = await b2bCreditService.addCreditHistory(companyId, -input.amount, `Capture payment for order ${orderId}`);
        return new StepResponse({
            result: captureResult,
            requested_amount: input.amount,
            available_balance: availableBalance,
            order_id: orderId,
            company_id: companyId
        });
    } catch (error) {
      console.error("Error capturing B2B credit payment:", error);
      return new StepResponse({
          result: false,
          requested_amount: input.amount,
          available_balance: 0
      });
    }
  }
);

/**
 * Workflow for capturing a payment using B2B company credit.
 *
 * This workflow checks if a company has sufficient available credit to capture a payment
 * for a specified amount. It uses the B2B credit module service to fetch the company's
 * available credit balance and determines if the requested payment can proceed.
 *
 * @workflow b2b-credit-capture-payment
 * @param input - The payment capture request containing the customer ID, amount, and order ID.
 * @returns A workflow response containing the capture status, the requested amount, and the available balance.
 *
 * @example
 * const response = await capturePaymentWorkflow({ customer_id: "customer_123", amount: 500, order_id: "order_456" });
 * // response: { result: true, requested_amount: 500, available_balance: 1000, order_id: "order_456" }
 */
const capturePaymentWorkflow = createWorkflow(
  "b2b-credit-capture-payment",
  (input: B2bCreditCapturePaymentRequest): WorkflowResponse<B2bCreditCapturePaymentResponse> => {
      const captureResponse = capturePaymentStep(input);
      return new WorkflowResponse(captureResponse);
  }
);

export default capturePaymentWorkflow;
