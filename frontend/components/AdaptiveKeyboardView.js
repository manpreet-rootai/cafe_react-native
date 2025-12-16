import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

const AdaptiveKeyboardView = ({
  children,
  style,
  scrollViewProps = {},
  contentContainerStyle,
  keyboardVerticalOffset = 0,
  scrollable = true,
}) => {
  const behavior = Platform.OS === 'ios' ? 'padding' : 'height';
  const Container = scrollable ? ScrollView : View;

  return (
    <KeyboardAvoidingView
      style={[styles.flex, style]}
      behavior={behavior}
      keyboardVerticalOffset={keyboardVerticalOffset}
    >
      <Container
        {...(scrollable ? scrollViewProps : {})}
        style={[scrollable ? styles.flex : null, scrollViewProps.style]}
        contentContainerStyle={
          scrollable
            ? [styles.contentContainer, contentContainerStyle]
            : contentContainerStyle
        }
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {children}
      </Container>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  contentContainer: {
    flexGrow: 1,
  },
});

export default AdaptiveKeyboardView;


