import React, { useState } from 'react';
import { Image, View, StyleSheet, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const SafeImage = ({ source, style, placeholder, ...props }) => {
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);

  const imageUri = typeof source === 'string' ? source : source?.uri;

  // If no source or error, show placeholder
  if (error || !imageUri || imageUri === 'null' || imageUri === 'undefined' || imageUri === '') {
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
        source={{ uri: imageUri }}
        style={[style, loading && styles.hidden]}
        onError={(e) => {
          if (__DEV__) {
            console.log('Image load error:', e.nativeEvent?.error || 'Unknown error', 'URI:', imageUri);
          }
          setError(true);
          setLoading(false);
        }}
        onLoad={() => {
          setLoading(false);
          setError(false);
        }}
        onLoadStart={() => {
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

