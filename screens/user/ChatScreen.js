import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
  Linking,
} from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import { getSocket } from '../../config/socket';
import api from '../../config/api';
import SafeImage from '../../components/SafeImage';

const ChatScreen = ({ route, navigation }) => {
  const { orderId, partnerName, partnerImage, partnerId, partnerPhone } = route.params || {};
  const { user } = useSelector((state) => state.auth);
  const [messages, setMessages] = useState([]);
  const [inputMessage, setInputMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [partnerTyping, setPartnerTyping] = useState(false);
  const [lastMessage, setLastMessage] = useState(null);
  const flatListRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const socket = getSocket();

  // Debug log params
  useEffect(() => {
    console.log('📞 ChatScreen params:', { orderId, partnerName, partnerImage, partnerId, partnerPhone });
  }, [orderId, partnerName, partnerImage, partnerId, partnerPhone]);

  useEffect(() => {
    if (!orderId) {
      navigation.goBack();
      return;
    }

    // Fetch chat messages
    fetchMessages();

    // Socket listeners
    if (socket) {
      socket.on('receive_message', handleReceiveMessage);
      socket.on('user_typing', handleTyping);

      // Join order room if not already joined
      socket.emit('joinOrderRoom', { orderId, role: 'customer', userId: user?._id });
    }

    return () => {
      if (socket) {
        socket.off('receive_message', handleReceiveMessage);
        socket.off('user_typing', handleTyping);
      }
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
    };
  }, [orderId, socket]);

  const fetchMessages = async () => {
    try {
      setLoading(true);
      const response = await api.get(`/chat/${orderId}`);
      if (response.data.success) {
        setMessages(response.data.data || []);
        // Scroll to bottom
        setTimeout(() => {
          flatListRef.current?.scrollToEnd({ animated: false });
        }, 100);
      }
    } catch (error) {
      console.error('Error fetching messages:', error);
    } finally {
      setLoading(false);
    }
  };

  const appendMessage = (message) => {
    if (!message) return;
    setMessages((prev) => {
      if (message._id && prev.some((msg) => msg._id === message._id)) {
        return prev;
      }
      return [...prev, message];
    });
    setLastMessage(message);
    setTimeout(() => {
      flatListRef.current?.scrollToEnd({ animated: true });
    }, 100);
  };

  const handleCall = () => {
    console.log('📞 handleCall triggered. Phone:', partnerPhone);
    
    if (!partnerPhone) {
      console.warn('⚠️ No phone number available for call');
      Alert.alert('Phone Not Available', 'Partner phone number is not available');
      return;
    }
    
    // Format phone number - remove spaces and special characters
    const cleanPhone = partnerPhone.toString().replace(/\D/g, '');
    const phoneUrl = `tel:${cleanPhone}`;
    
    console.log('📱 Phone URL:', phoneUrl);
    
    Alert.alert(
      'Call Delivery Partner',
      `Call ${partnerName} at ${partnerPhone}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Call',
          onPress: () => {
            console.log('📱 Opening dialer with:', phoneUrl);
            Linking.openURL(phoneUrl).catch((err) => {
              console.error('❌ Call failed:', err);
              Alert.alert('Error', 'Unable to make phone call');
            });
          },
        },
      ]
    );
  };

  const handleReceiveMessage = (data) => {
    if (data.orderId === orderId && data.message) {
      appendMessage(data.message);
    }
  };

  const handleTyping = (data) => {
    if (data.orderId === orderId && data.userId !== user?._id) {
      setPartnerTyping(data.isTyping);
      if (data.isTyping) {
        setTimeout(() => setPartnerTyping(false), 3000);
      }
    }
  };

  const handleSendMessage = async () => {
    if (!inputMessage.trim() || sending) return;

    const messageText = inputMessage.trim();
    setInputMessage('');
    setSending(true);

    // Stop typing indicator
    if (socket) {
      socket.emit('typing', { orderId, userId: user?._id, isTyping: false });
    }

    try {
      const response = await api.post(`/chat/${orderId}`, { message: messageText });
      if (response.data.success) {
        appendMessage(response.data.data);
      }
    } catch (error) {
      console.error('Error sending message:', error);
      setInputMessage(messageText); // Restore message on error
    } finally {
      setSending(false);
    }
  };

  const handleInputChange = (text) => {
    setInputMessage(text);

    // Send typing indicator
    if (socket && text.length > 0) {
      socket.emit('typing', { orderId, userId: user?._id, isTyping: true });

      // Clear previous timeout
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }

      // Stop typing after 2 seconds of no input
      typingTimeoutRef.current = setTimeout(() => {
        socket.emit('typing', { orderId, userId: user?._id, isTyping: false });
      }, 2000);
    }
  };

  const formatTime = (timestamp) => {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    const now = new Date();
    const diff = now - date;
    const minutes = Math.floor(diff / 60000);

    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (date.toDateString() === now.toDateString()) {
      return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    }
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  const renderMessage = ({ item }) => {
    const isMe = item.senderId?._id?.toString() === user?._id?.toString() || 
                 item.senderId?.toString() === user?._id?.toString();
    
    // Get sender profile picture - handle both populated and non-populated senderId
    const senderProfilePicture = typeof item.senderId === 'object' 
      ? (item.senderId.profilePicture || item.senderId.deliveryInfo?.profileImage || item.senderId.vendorInfo?.profileImage)
      : null;
    
    return (
      <View style={[styles.messageContainer, isMe ? styles.myMessage : styles.theirMessage]}>
        {!isMe && senderProfilePicture && (
          <SafeImage
            source={senderProfilePicture}
            style={styles.messageAvatar}
            placeholder={
              <View style={styles.messageAvatarPlaceholder}>
                <Ionicons name="person" size={16} color="#64748B" />
              </View>
            }
          />
        )}
        {!isMe && !senderProfilePicture && (
          <View style={styles.messageAvatarPlaceholder}>
            <Ionicons name="person" size={16} color="#64748B" />
          </View>
        )}
        <View style={[styles.messageBubble, isMe ? styles.myBubble : styles.theirBubble]}>
          <Text style={[styles.messageText, isMe ? styles.myText : styles.theirText]}>
            {item.message}
          </Text>
          <Text style={[styles.messageTime, isMe ? styles.myTime : styles.theirTime]}>
            {formatTime(item.timestamp)}
            {isMe && (item.read ? ' ✓✓' : ' ✓')}
          </Text>
        </View>
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#14A800" />
      </View>
    );
  }

  const getMessageKey = (item, index) => {
    if (item?._id) return item._id.toString();
    const senderId =
      (typeof item.senderId === 'object' ? item.senderId?._id || item.senderId?.id : item.senderId) ||
      'unknown';
    const timestamp = item.timestamp || item.createdAt || Date.now();
    return `${senderId}-${timestamp}-${index}`;
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <View style={styles.headerContent}>
          {partnerImage && (
            <SafeImage source={partnerImage} style={styles.headerAvatar} />
          )}
          {!partnerImage && (
            <View style={styles.headerAvatarPlaceholder}>
              <Ionicons name="person" size={24} color="#14A800" />
            </View>
          )}
          <View style={styles.headerText}>
            <Text style={styles.headerName}>{partnerName || 'Delivery Partner'}</Text>
            {partnerTyping ? (
              <Text style={styles.typingText}>typing...</Text>
            ) : lastMessage ? (
              <Text style={styles.lastMessageText}>
                Last message {lastMessage.timestamp ? new Date(lastMessage.timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : 'Just now'}
              </Text>
            ) : (
              <Text style={styles.lastMessageText}>No messages yet</Text>
            )}
          </View>
        </View>
        <TouchableOpacity onPress={handleCall} style={styles.callButton}>
          <Ionicons name="call" size={22} color="#fff" />
        </TouchableOpacity>
      </View>

      <FlatList
        ref={flatListRef}
        data={messages}
        renderItem={renderMessage}
        keyExtractor={getMessageKey}
        contentContainerStyle={styles.messagesList}
        onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No messages yet</Text>
            <Text style={styles.emptySubtext}>Start a conversation</Text>
          </View>
        }
      />

      <View style={styles.inputContainer}>
        <TextInput
          style={styles.input}
          placeholder="Type a message..."
          placeholderTextColor="#94A3B8"
          value={inputMessage}
          onChangeText={handleInputChange}
          multiline
          maxLength={500}
        />
        <TouchableOpacity
          style={[styles.sendButton, (!inputMessage.trim() || sending) && styles.sendButtonDisabled]}
          onPress={handleSendMessage}
          disabled={!inputMessage.trim() || sending}
        >
          {sending ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Ionicons name="send" size={20} color="#fff" />
          )}
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    backgroundColor: '#14A800',
    paddingTop: 50,
    paddingBottom: 16,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    marginRight: 12,
    padding: 4,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  headerAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    marginRight: 12,
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  headerAvatarPlaceholder: {
    width: 48,
    height: 48,
    borderRadius: 24,
    marginRight: 12,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerText: {
    flex: 1,
  },
  headerName: {
    fontSize: 18,
    fontWeight: '700',
    color: '#fff',
    marginBottom: 4,
  },
  lastMessageText: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.8)',
  },
  typingText: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.8)',
    fontStyle: 'italic',
  },
  callButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  messagesList: {
    padding: 16,
  },
  messageContainer: {
    flexDirection: 'row',
    marginBottom: 12,
    alignItems: 'flex-end',
  },
  myMessage: {
    justifyContent: 'flex-end',
  },
  theirMessage: {
    justifyContent: 'flex-start',
  },
  messageAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  messageAvatarPlaceholder: {
    width: 32,
    height: 32,
    borderRadius: 16,
    marginRight: 8,
    backgroundColor: '#E2E8F0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  messageBubble: {
    maxWidth: '75%',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 18,
  },
  myBubble: {
    backgroundColor: '#14A800',
    borderBottomRightRadius: 4,
  },
  theirBubble: {
    backgroundColor: '#fff',
    borderBottomLeftRadius: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  messageText: {
    fontSize: 15,
    lineHeight: 20,
  },
  myText: {
    color: '#fff',
  },
  theirText: {
    color: '#0F172A',
  },
  messageTime: {
    fontSize: 11,
    marginTop: 4,
  },
  myTime: {
    color: 'rgba(255, 255, 255, 0.8)',
  },
  theirTime: {
    color: '#64748B',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#64748B',
    marginBottom: 4,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#94A3B8',
  },
  inputContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    alignItems: 'flex-end',
  },
  input: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    maxHeight: 100,
    fontSize: 15,
    color: '#0F172A',
    marginRight: 8,
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#14A800',
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendButtonDisabled: {
    backgroundColor: '#CBD5E1',
  },
});

export default ChatScreen;

