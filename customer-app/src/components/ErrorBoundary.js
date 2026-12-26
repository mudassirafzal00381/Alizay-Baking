// catches unexpected app errors 
//  shows an error message with a Try Again button 
// instead of a broken screen
//  It allows users to try again and helps developers identify errors.

// Imports
import React, { Component } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, SafeAreaView } from 'react-native';
import COLORS from '../constants/colors';
import { SIZES } from '../constants/theme';
import { reportProblem } from '../utils/problems';

// Error boundary class component
class ErrorBoundary extends Component {
  // Initial error state
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  // Turn on fallback UI when an error happens
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  // Log crash details in development mode; otherwise tell the bakery, without personal data
  componentDidCatch(error, errorInfo) {
    if (__DEV__) {
      console.error('ErrorBoundary caught an error:', error, errorInfo);
    }
    reportProblem(error, { componentStack: errorInfo?.componentStack });
  }

  // Reset error state so user can try again
  handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  // Show fallback crash screen or normal app screens
  render() {
    if (this.state.hasError) {
      return (
        <SafeAreaView style={styles.container}>
          <Text style={styles.emoji}>😕</Text>
          <Text style={styles.title}>Oops! Something went wrong</Text>
          <Text style={styles.subtitle}>Please restart the app or try again</Text>
          <TouchableOpacity style={styles.button} onPress={this.handleReset}>
            <Text style={styles.buttonText}>Try Again</Text>
          </TouchableOpacity>
        </SafeAreaView>
      );
    }

    return this.props.children;
  }
}

// Fallback screen styles
const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    padding: SIZES.spacingLg,
  },
  emoji: {
    fontSize: 60,
    marginBottom: SIZES.spacingLg,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.black,
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 15,
    color: COLORS.gray,
    textAlign: 'center',
    marginBottom: SIZES.spacingXl,
  },
  button: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: SIZES.spacingXl,
    paddingVertical: 14,
    borderRadius: SIZES.radiusFull,
  },
  buttonText: {
    color: COLORS.white,
    fontWeight: 'bold',
    fontSize: 16,
  }
});

// Export error boundary
export default ErrorBoundary;
