import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

/**
 * Turn-by-Turn Navigation Banner
 * Displays current navigation instruction (like Google Maps)
 */
const TurnByTurnBanner = ({ instruction, distance, isVisible = true }) => {
  if (!isVisible || !instruction) return null;

  const getDirectionIcon = (instruction) => {
    const lower = instruction.toLowerCase();
    if (lower.includes('left')) return 'arrow-back';
    if (lower.includes('right')) return 'arrow-forward';
    if (lower.includes('straight') || lower.includes('continue')) return 'arrow-up';
    if (lower.includes('u-turn')) return 'swap-horizontal';
    return 'navigate';
  };

  return (
    <View style={styles.banner}>
      <View style={styles.iconContainer}>
        <Ionicons name={getDirectionIcon(instruction)} size={28} color="#fff" />
      </View>
      <View style={styles.textContainer}>
        <Text style={styles.instructionText}>{instruction}</Text>
        {distance && <Text style={styles.distanceText}>{distance}</Text>}
      </View>
      <View style={styles.assistantButton}>
        <Ionicons name="mic" size={20} color="#4285F4" />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  banner: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: '#1A7F3A',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    zIndex: 1000,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
  },
  iconContainer: {
    marginRight: 12,
  },
  textContainer: {
    flex: 1,
  },
  instructionText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  distanceText: {
    color: 'rgba(255, 255, 255, 0.9)',
    fontSize: 14,
    marginTop: 2,
  },
  assistantButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
  },
});

export default TurnByTurnBanner;

