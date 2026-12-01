import { usePushNotifications } from '../hooks/usePushNotifications';

/**
 * Component to display and manage push notification settings
 */
export const NotificationSettings = () => {
    const {
        isSupported,
        supportError,
        permission,
        isSubscribed,
        isLoading,
        error,
        subscribe,
        unsubscribe,
        clearError
    } = usePushNotifications();

    if (!isSupported) {
        return (
            <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-md shadow-sm max-w-md w-full mt-4">
                <h3 className="text-yellow-800 font-semibold">Notifications Unsupported</h3>
                <p className="text-yellow-700 text-sm mt-1">{supportError}</p>
            </div>
        );
    }

    return (
        <div className="p-6 bg-white rounded-xl shadow-md border border-gray-100 max-w-md w-full transition-all mt-4">
            <h2 className="text-xl font-bold text-gray-900 mb-5">Push Notifications</h2>
            
            <div className="space-y-5">
                {/* Status Indicators */}
                <div className="flex flex-col space-y-3 text-sm text-gray-600 bg-gray-50 p-4 rounded-lg">
                    <div className="flex justify-between items-center">
                        <span className="font-medium">Browser Permission:</span>
                        <span className={`px-2 py-1 rounded text-xs font-bold uppercase tracking-wider ${permission === 'granted' ? 'bg-green-100 text-green-700' : permission === 'denied' ? 'bg-red-100 text-red-700' : 'bg-gray-200 text-gray-700'}`}>
                            {permission}
                        </span>
                    </div>
                    <div className="flex justify-between items-center">
                        <span className="font-medium">Device Subscription:</span>
                        <span className={`px-2 py-1 rounded text-xs font-bold uppercase tracking-wider ${isSubscribed ? 'bg-green-100 text-green-700' : 'bg-gray-200 text-gray-700'}`}>
                            {isSubscribed ? 'Active' : 'Inactive'}
                        </span>
                    </div>
                </div>

                {/* Error Display */}
                {error && (
                    <div className="bg-red-50 text-red-700 p-3 rounded-md text-sm flex justify-between items-center">
                        <span>{error}</span>
                        <button onClick={clearError} className="text-red-500 hover:text-red-700 font-bold ml-4">&times;</button>
                    </div>
                )}

                {/* Actions */}
                <div className="pt-2">
                    {permission === 'denied' ? (
                        <p className="text-sm text-red-500 text-center font-medium bg-red-50 p-3 rounded-md border border-red-100">
                            You have blocked notifications. Please update your browser settings to enable them.
                        </p>
                    ) : (
                        <button
                            onClick={isSubscribed ? unsubscribe : subscribe}
                            disabled={isLoading}
                            className={`w-full py-3 px-4 rounded-lg font-bold transition-all focus:outline-none focus:ring-2 focus:ring-offset-2 ${
                                isLoading 
                                    ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                                    : isSubscribed
                                        ? 'bg-red-50 text-red-600 hover:bg-red-100 focus:ring-red-500 border border-red-200'
                                        : 'bg-indigo-600 text-white hover:bg-indigo-700 focus:ring-indigo-500 shadow-sm hover:shadow-md'
                            }`}
                        >
                            {isLoading ? 'Processing Request...' : isSubscribed ? 'Disable Notifications' : 'Enable Notifications'}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
};
