import { useState, useEffect, useCallback } from 'react';
import { notificationService } from '../services/notificationService';

export interface PushNotificationState {
    isSupported: boolean;
    supportError: string;
    permission: NotificationPermission;
    isSubscribed: boolean;
    isLoading: boolean;
    error: string | null;
}

export const usePushNotifications = () => {
    const [isSupported, setIsSupported] = useState(false);
    const [supportError, setSupportError] = useState('');
    const [permission, setPermission] = useState<NotificationPermission>('default');
    const [isSubscribed, setIsSubscribed] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const checkSubscriptionStatus = useCallback(async () => {
        try {
            const subscription = await notificationService.getExistingSubscription();
            setIsSubscribed(!!subscription);
        } catch (err) {
            console.error('Error checking subscription status', err);
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        const support = notificationService.checkSupport();
        setIsSupported(support.supported);
        
        if (!support.supported) {
            setSupportError(support.error || 'Push notifications not supported by browser');
            setIsLoading(false);
            return;
        }

        if ('Notification' in window) {
            setPermission(Notification.permission);
        }

        // Wait for the Service Worker to be ready
        notificationService.getRegistration()
            .then(() => {
                checkSubscriptionStatus();
            })
            .catch(err => {
                setError(err.message || 'Error getting Service Worker registration');
                setIsLoading(false);
            });
    }, [checkSubscriptionStatus]);

    // Added: Trigger a local welcome notification every 3 minutes
    useEffect(() => {
        let intervalId: number;

        if (isSubscribed) {
            intervalId = setInterval(() => {
                notificationService.getRegistration().then(reg => {
                    reg.showNotification('Welcome to Dosa Charcoal!', {
                        body: 'This is your 3-minute reminder. Enjoy our food!',
                        icon: '/pwa-192x192.png',
                        vibrate: [100, 50, 100],
                        data: { url: '/' }
                    } as any);
                });
            }, 1 * 60 * 1000); // 3 minutes
        }

        return () => {
            if (intervalId) clearInterval(intervalId);
        };
    }, [isSubscribed]);

    const subscribe = async () => {
        setIsLoading(true);
        setError(null);
        try {
            await notificationService.requestPermission();
            setPermission(Notification.permission);
            await notificationService.subscribe();
            setIsSubscribed(true);
        } catch (err: any) {
            setError(err.message || 'Failed to enable notifications');
            if ('Notification' in window) {
                setPermission(Notification.permission);
            }
        } finally {
            setIsLoading(false);
        }
    };

    const unsubscribe = async () => {
        setIsLoading(true);
        setError(null);
        try {
            await notificationService.unsubscribe();
            setIsSubscribed(false);
        } catch (err: any) {
            setError(err.message || 'Failed to disable notifications');
        } finally {
            setIsLoading(false);
        }
    };

    const clearError = () => setError(null);

    return {
        isSupported,
        supportError,
        permission,
        isSubscribed,
        isLoading,
        error,
        subscribe,
        unsubscribe,
        clearError
    };
};
