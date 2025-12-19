import React, { useMemo, useState } from 'react';
import { Image, View, StyleSheet, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import api from '../config/api';

const ENV_IMAGE_BASE = process.env.EXPO_PUBLIC_API_BASE_URL || process.env.API_BASE_URL || '';
const STRIPPED_ENV_HOST = ENV_IMAGE_BASE.replace(/\/api\/?$/, '');
const DEFAULT_IMAGE_HOST = STRIPPED_ENV_HOST || 'http://localhost:4000';
const LEGACY_HOSTS = [
  'http://192.168.1.6:4000',
  'http://192.168.1.4:4000',
  'http://localhost:4000',
  'http://127.0.0.1:4000',
];

const stripTrailingSlash = (value = '') => value.replace(/\/+$/, '');
const getBaseHost = () => {
  const baseURL = api?.defaults?.baseURL;
  if (typeof baseURL === 'string' && baseURL.length > 0) {
    return stripTrailingSlash(baseURL.replace(/\/api\/?$/, ''));
  }
  return stripTrailingSlash(DEFAULT_IMAGE_HOST);
};

const normalizeImageUri = (uri) => {
  if (!uri) return uri;
  
  // Handle file:// URIs - these are local files and shouldn't be sent to server
  if (uri.startsWith('file://') || uri.startsWith('content://')) {
    // For local files, return as-is (React Native Image can handle these)
    return uri;
  }
  
  const currentHost = getBaseHost();
  let normalized = uri.trim();

  if (/^https?:\/\//i.test(normalized)) {
    LEGACY_HOSTS.forEach((legacyHost) => {
      const cleanLegacy = stripTrailingSlash(legacyHost);
      if (normalized.startsWith(cleanLegacy) && cleanLegacy !== currentHost) {
        normalized = normalized.replace(cleanLegacy, currentHost);
      }
    });
    return normalized;
  }

  if (normalized.startsWith('/')) {
    return `${currentHost}${normalized}`;
  }

  return `${currentHost}/${normalized}`;
};

const SafeImage = ({ source, style, placeholder, ...props }) => {
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);

  const resolvedUri = useMemo(() => {
    const raw = typeof source === 'string' ? source : source?.uri;
    
    // Return early if no source
    if (!raw || raw === 'null' || raw === 'undefined' || raw === '') {
      console.log('🖼️ SafeImage: No source provided', { raw });
      return null;
    }
    
    const normalized = normalizeImageUri(raw);
    console.log('🖼️ SafeImage normalized:', { 
      raw, 
      normalized, 
      isValid: !(!normalized || normalized === 'null' || normalized === 'undefined' || normalized === '') 
    });
    return normalized;
  }, [source]);

  // If no source or error, show placeholder
  if (error || !resolvedUri) {
    console.log('🖼️ SafeImage showing placeholder. Error:', error, 'URI:', resolvedUri);
    return (
      <View style={[style, styles.placeholder]}>
        {placeholder || <Ionicons name="image-outline" size={24} color="#ccc" />}
      </View>
    );
  }

  return (
    <View style={[{ position: 'relative' }, style]}>
      {loading && (
        <View style={[StyleSheet.absoluteFill, styles.loadingContainer]}>
          <ActivityIndicator size="small" color="#14A800" />
        </View>
      )}
      <Image
        {...props}
        source={{ uri: resolvedUri }}
        style={[style, loading && styles.hidden]}
        onError={(e) => {
          console.error('❌ SafeImage load error:', e.nativeEvent?.error || 'Unknown error', 'URI:', resolvedUri);
          setError(true);
          setLoading(false);
        }}
        onLoad={() => {
          console.log('✅ SafeImage loaded successfully:', resolvedUri);
          setLoading(false);
          setError(false);
        }}
        onLoadStart={() => {
          console.log('⏳ SafeImage loading:', resolvedUri);
          setLoading(true);
          setError(false);
        }}
        resizeMode={props.resizeMode || "cover"}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  placeholder: {
    backgroundColor: '#f5f5f5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingContainer: {
    backgroundColor: '#f5f5f5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  hidden: {
    opacity: 0,
  },
});

export default SafeImage;
