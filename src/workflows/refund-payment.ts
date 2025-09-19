import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import { B2B_CREDIT_MODULE } from "../modules/b2b-credit";
import B2bCreditModuleService from "../modules/b2b-credit/service";
import { Modules } from "@medusajs/framework/utils";

export type B2bCreditRefundPaymentRequest = {
    amount: number
    payment_session_id: string
}

export type B2bCreditRefundPaymentResponse = {
    result: boolean
    amount: number
    order_id?: string
}

/**
 * Step for refunding a payment using B2B company credit.
 *
 * This step processes a refund by updating the company's credit balance for a specified amount and order.
 * It retrieves the order and associated customer, verifies the refund amount, and uses the B2B credit module
 * service to add a credit history entry for the refund. The step returns the result and refunded amount.
 *
 * @step b2b-credit-refund-payment-step
 * @param input - The refund request containing the amount and order ID.
 * @param input.amount - The amount to be refunded to the company's credit.
 * @param input.order_id - The unique identifier of the order for which the refund is being processed.
 * @param context.container - The dependency injection container used to resolve services.
 * @returns A StepResponse containing the refund status and the refunded amount.
 * @throws Will return a failed status if an error occurs during the refund process.
 */
const refundPaymentStep = createStep(
  "b2b-credit-refund-payment-step",
  async (
    input: B2bCreditRefundPaymentRequest,
    { container }
  ): Promise<StepResponse<B2bCreditRefundPaymentResponse>> => {
    try {
        const b2bCreditService: B2bCreditModuleService = container.resolve(B2B_CREDIT_MODULE);

        const orderService = container.resolve(Modules.ORDER);
        const paymentSessionId = input.payment_session_id;
        const orderId = await b2bCreditService.getOrderIdByPaymentSessionId(paymentSessionId);
        if (!orderId) {
            throw new Error("Order ID not found");
        }
        const order = await orderService.retrieveOrder(orderId);
        if (!order) {
            throw new Error("Order not found: " + orderId);
        }

        const customerId = order.customer_id;
        if (!customerId) {
            throw new Error("Customer not found for order: " + orderId);
        }

        const amount = input.amount ? Number(input.amount) : 0;
        if (amount <= 0) {
            throw new Error("Invalid refund amount: " + input.amount);
        }

        const companyId = await b2bCreditService.getCustomerCompanyId(customerId);
        if (!companyId) {
            throw new Error("Company not found for customer: " + customerId);
        }

        const refundResult = await b2bCreditService.addCreditHistory(
            companyId,
            amount,
            "Refund for order: " + order.id
        );
        if (!refundResult) {
            throw new Error("Failed to refund B2B credit payment");
        }

        return new StepResponse({
            result: true,
            amount: input.amount,
            order_id: order.id
        });
    } catch (error) {
      console.error("Error refunding B2B credit payment:", error);
      return new StepResponse({
          result: false,
          amount: input.amount,
      });
    }
  }
);

/**
 * Workflow for refunding a payment using B2B company credit.
 *
 * This workflow processes a refund by updating the company's credit balance
 * for a specified amount and order. It uses the B2B credit module service to
 * perform the refund operation and returns the result and refunded amount.
 *
 * @workflow b2b-credit-refund-payment
 * @param input - The refund request containing the amount and order ID.
 * @returns A workflow response containing the refund status and the refunded amount.
 *
 * @example
 * const response = await refundPaymentWorkflow({ amount: 200, order_id: "order_456" });
 * // response: { result: true, amount: 200 }
 */
const refundPaymentWorkflow = createWorkflow(
  "b2b-credit-refund-payment",
  (input: B2bCreditRefundPaymentRequest): WorkflowResponse<B2bCreditRefundPaymentResponse> => {
      const refundResponse = refundPaymentStep(input);
      return new WorkflowResponse(refundResponse);
  }
);

export default refundPaymentWorkflow;
