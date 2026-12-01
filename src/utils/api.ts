/**
 * API utility functions for push notification backend communication
 */

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

/**
 * Saves a push subscription to the backend
 */
export const saveSubscription = async (subscription: PushSubscription): Promise<Response> => {
    return fetch(`${API_BASE_URL}/notifications/subscribe`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(subscription),
    });
};

/**
 * Deletes a push subscription from the backend
 */
export const deleteSubscription = async (subscription: PushSubscription): Promise<Response> => {
    return fetch(`${API_BASE_URL}/notifications/unsubscribe`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({ endpoint: subscription.endpoint }),
    });
};

/**
 * Gets the current subscription status from the backend
 */
export const getSubscriptionStatus = async (endpoint: string): Promise<Response> => {
    return fetch(`${API_BASE_URL}/notifications/status?endpoint=${encodeURIComponent(endpoint)}`);
};
