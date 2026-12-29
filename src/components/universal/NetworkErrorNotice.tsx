import React from 'react';
import { Button, Card, CardContent, Typography } from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';

interface NetworkErrorNoticeProps {
    /** What failed to load, e.g. "this pool". */
    what: string;
    onRetry: () => void;
}

/**
 * Shown when a lookup failed for network reasons (public RPC or profiles
 * service unreachable, rate-limited or timed out) rather than because the
 * thing doesn't exist, so the visitor gets a retry instead of a false
 * "not found".
 */
const NetworkErrorNotice: React.FC<NetworkErrorNoticeProps> = ({ what, onRetry }) => (
    <Card>
        <CardContent sx={{ textAlign: 'center', py: 4 }}>
            <Typography variant="h6" sx={{ mb: 0.5 }}>Couldn&apos;t reach the network</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                We couldn&apos;t load {what} just now. This is usually temporary.
            </Typography>
            <Button variant="contained" startIcon={<RefreshIcon />} onClick={onRetry} sx={{ textTransform: 'none' }}>
                Retry
            </Button>
        </CardContent>
    </Card>
);

export default NetworkErrorNotice;
