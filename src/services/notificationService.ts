// import { saveSubscription, deleteSubscription } from '../utils/api';

/**
 * Base64 to Uint8Array converter for VAPID key
 */
const urlBase64ToUint8Array = (base64String: string): Uint8Array => {
    const padding = '='.repeat((4 - base64String.length % 4) % 4);
    const base64 = (base64String + padding)
        .replace(/-/g, '+')
        .replace(/_/g, '/');

    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);

    for (let i = 0; i < rawData.length; ++i) {
        outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
}

export interface SupportStatus {
    supported: boolean;
    error?: string;
}

/**
 * Notification Service handling SW and Push API interactions
 */
class NotificationService {
    private vapidPublicKey: string;

    constructor() {
        this.vapidPublicKey = import.meta.env.VITE_VAPID_PUBLIC_KEY || '';
    }

    /**
     * Checks browser support for Push Notifications
     */
    checkSupport(): SupportStatus {
        if (!('serviceWorker' in navigator)) {
            return { supported: false, error: 'Service Workers are not supported' };
        }
        if (!('PushManager' in window)) {
            return { supported: false, error: 'Push API is not supported' };
        }
        if (!('Notification' in window)) {
            return { supported: false, error: 'Notification API is not supported' };
        }
        return { supported: true };
    }

    /**
     * Gets the active Service Worker registration
     */
    async getRegistration(): Promise<ServiceWorkerRegistration> {
        return await navigator.serviceWorker.ready;
    }

    /**
     * Requests notification permissions from the user
     */
    async requestPermission(): Promise<NotificationPermission> {
        const permission = await Notification.requestPermission();
        if (permission !== 'granted') {
            throw new Error('Notification permission denied');
        }
        return permission;
    }

    /**
     * Retrieves existing push subscription
     */
    async getExistingSubscription(): Promise<PushSubscription | null> {
        const registration = await this.getRegistration();
        return await registration.pushManager.getSubscription();
    }

    /**
     * Creates a new push subscription
     */
    async subscribe(): Promise<PushSubscription> {
        if (!this.vapidPublicKey) {
            throw new Error('VAPID public key is not configured');
        }

        const registration = await this.getRegistration();
        const convertedVapidKey = urlBase64ToUint8Array(this.vapidPublicKey);
        
        try {
            const subscription = await registration.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: convertedVapidKey as any
            });

            // Save to backend API (COMMENTED OUT FOR NOW)
            // await saveSubscription(subscription);
            
            return subscription;
        } catch (error) {
            console.error('Failed to subscribe user:', error);
            throw error;
        }
    }

    /**
     * Unsubscribes the user
     */
    async unsubscribe(): Promise<boolean> {
        const subscription = await this.getExistingSubscription();
        if (subscription) {
            try {
                // Delete from backend API (COMMENTED OUT FOR NOW)
                // await deleteSubscription(subscription);
                
                // Unsubscribe from PushManager
                const successful = await subscription.unsubscribe();
                return successful;
            } catch (error) {
                console.error('Failed to unsubscribe user:', error);
                throw error;
            }
        }
        return false;
    }
}

export const notificationService = new NotificationService();
