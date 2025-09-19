import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import { Modules } from "@medusajs/framework/utils";
import { PaymentSessionStatus } from "@medusajs/framework/types";
import { B2B_CREDIT_MODULE } from "../modules/b2b-credit";
import B2bCreditModuleService from "../modules/b2b-credit/service";

export type B2bCreditGetOrderStatusRequest = {
    payment_session_id: string
}

export type B2bCreditGetOrderStatusResponse = {
    order_id: string
    status: PaymentSessionStatus
}

/**
 * Step for retrieving the status of an order using the B2B credit module.
 *
 * This step fetches the order status for a given order ID by utilizing the Medusa order service.
 * It returns the order ID and its current status.
 *
 * @step b2b-credit-get-order-status-step
 * @param input - The request object containing the order ID.
 * @param input.order_id - The unique identifier of the order whose status is to be retrieved.
 * @param context.container - The dependency injection container used to resolve services.
 * @returns A StepResponse containing the order ID and its status.
 * @throws Will throw an error if the order is not found or if retrieval fails.
 */
const getOrderStatusStep = createStep(
  "b2b-credit-get-order-status-step",
  async (
    input: B2bCreditGetOrderStatusRequest,
    { container }
  ): Promise<StepResponse<B2bCreditGetOrderStatusResponse>> => {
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

        return new StepResponse({
            order_id: orderId,
            status: order.status as PaymentSessionStatus,
        });
    } catch (error) {
      console.error("Error getting B2B order status:", error);
      throw new Error("Failed to get B2B order status");
    }
  }
);

/**
 * Retrieves the status of an order using the B2B credit module.
 *
 * This workflow consists of a single step that fetches the order status for a given order ID.
 * It utilizes the Medusa order service to retrieve the order and returns its status.
 *
 * @workflow b2b-credit-get-order-status
 * @param input - The request object containing the order ID.
 * @param input.order_id - The unique identifier of the order whose status is to be retrieved.
 * @returns A workflow response containing the order ID and its status.
 *
 * @example
 * const response = await getOrderStatusStepWorkflow({ order_id: "order_123" });
 * // response: { order_id: "order_123", status: "completed" }
 */
const getOrderStatusStepWorkflow = createWorkflow(
  "b2b-credit-get-order-status",
  (input: B2bCreditGetOrderStatusRequest): WorkflowResponse<B2bCreditGetOrderStatusResponse> => {
      const getOrderStatusResponse = getOrderStatusStep(input);
      return new WorkflowResponse(getOrderStatusResponse);
  }
);

export default getOrderStatusStepWorkflow;
