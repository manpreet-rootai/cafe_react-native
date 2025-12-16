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
  Linking,
} from 'react-native';
import { useSelector } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import { getSocket } from '../../config/socket';
import api from '../../config/api';
import SafeImage from '../../components/SafeImage';

const DeliveryChatScreen = ({ route, navigation }) => {
  const { orderId, customerName, customerImage, customerId, customerPhone } = route.params || {};
  const { user } = useSelector((state) => state.auth);
  const [messages, setMessages] = useState([]);
  const [inputMessage, setInputMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [customerTyping, setCustomerTyping] = useState(false);
  const flatListRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const socket = getSocket();

  // Debug log params
  useEffect(() => {
    console.log('📞 DeliveryChatScreen params:', { orderId, customerName, customerImage, customerId, customerPhone });
  }, [orderId, customerName, customerImage, customerId, customerPhone]);

  useEffect(() => {
    if (!orderId) {
      navigation.goBack();
      return;
    }

    fetchMessages();

    if (socket) {
      socket.on('receive_message', handleReceiveMessage);
      socket.on('user_typing', handleTyping);
      socket.emit('joinOrderRoom', { orderId, role: 'driver', userId: user?._id });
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
    setTimeout(() => {
      flatListRef.current?.scrollToEnd({ animated: true });
    }, 100);
  };

  const handleReceiveMessage = (data) => {
    if (data.orderId === orderId && data.message) {
      appendMessage(data.message);
    }
  };

  const handleTyping = (data) => {
    if (data.orderId === orderId && data.userId !== user?._id) {
      setCustomerTyping(data.isTyping);
      if (data.isTyping) {
        setTimeout(() => setCustomerTyping(false), 3000);
      }
    }
  };

  const handleSendMessage = async () => {
    if (!inputMessage.trim() || sending) return;

    const messageText = inputMessage.trim();
    setInputMessage('');
    setSending(true);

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
      setInputMessage(messageText);
    } finally {
      setSending(false);
    }
  };

  const handleInputChange = (text) => {
    setInputMessage(text);

    if (socket && text.length > 0) {
      socket.emit('typing', { orderId, userId: user?._id, isTyping: true });

      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }

      typingTimeoutRef.current = setTimeout(() => {
        socket.emit('typing', { orderId, userId: user?._id, isTyping: false });
      }, 2000);
    }
  };

  const formatTime = (timestamp) => {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    const now = new Date();
    const minutes = Math.floor((now - date) / 60000);

    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (date.toDateString() === now.toDateString()) {
      return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    }
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  const renderMessage = ({ item }) => {
    const isMe =
      item.senderId?._id?.toString() === user?._id?.toString() ||
      item.senderId?.toString() === user?._id?.toString();

    // Get sender profile picture - handle both populated and non-populated senderId
    const senderProfilePicture = typeof item.senderId === 'object' 
      ? (item.senderId.profilePicture || item.senderId.deliveryInfo?.profileImage || item.senderId.vendorInfo?.profileImage)
      : null;

    return (
      <View
        style={[
          styles.messageContainer,
          isMe ? styles.myMessage : styles.theirMessage,
        ]}
      >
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

  const getLastSeen = () => {
    if (!messages.length) return 'No conversation yet';
    const latest = messages[messages.length - 1];
    return `Last message ${formatTime(latest?.timestamp || latest?.createdAt)}`;
  };

  const handleCallCustomer = () => {
    console.log('📞 handleCallCustomer triggered. Phone:', customerPhone);
    
    if (!customerPhone) {
      console.warn('⚠️ No customer phone number available for call');
      return;
    }

    // Format phone number - remove spaces and special characters
    const cleanPhone = customerPhone.toString().replace(/\D/g, '');
    const phoneUrl = `tel:${cleanPhone}`;
    
    console.log('📱 Phone URL:', phoneUrl);
    console.log('📱 Opening dialer with:', phoneUrl);
    
    Linking.openURL(phoneUrl).catch((err) => {
      console.error('❌ Call failed:', err);
    });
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
      (typeof item.senderId === 'object'
        ? item.senderId?._id || item.senderId?.id
        : item.senderId) || 'unknown';
    const timestamp = item.timestamp || item.createdAt || Date.now();
    return `${senderId}-${timestamp}-${index}`;
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      {/* GREEN HEADER */}
     <View style={styles.header}>
  <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
    <Ionicons name="chevron-back" size={22} color="#14A800" />
  </TouchableOpacity>

 
  {/* Avatar */}
  <SafeImage source={customerImage} style={styles.headerAvatar} />

  {/* Name + Last Seen */}
  <View style={styles.headerTextWrapper}>
    <Text style={styles.headerName} numberOfLines={1}>
      {customerName || 'Customer'}
    </Text>
    <Text style={styles.typingText}>
      {customerTyping ? 'Typing…' : getLastSeen()}
    </Text>
  </View>
   {/* Call Icon Right After Back Button */}
  <TouchableOpacity
    style={[styles.callButton, !customerPhone && styles.callButtonDisabled]}
    onPress={handleCallCustomer}
    disabled={!customerPhone}
  >
    <Ionicons
      name="call"
      size={18}
      color={customerPhone ? '#14a800' : '#14A800'}
    />
  </TouchableOpacity>

</View>


      {/* CHAT LIST */}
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

      {/* INPUT BAR */}
      <View style={styles.inputContainer}>
        <TextInput
          style={styles.input}
          placeholder="Type a message..."
          placeholderTextColor="#14a800"
          value={inputMessage}
          onChangeText={handleInputChange}
          multiline
          maxLength={500}
        />
        <TouchableOpacity
          style={[
            styles.sendButton,
            (!inputMessage.trim() || sending) && styles.sendButtonDisabled,
          ]}
          onPress={handleSendMessage}
          disabled={!inputMessage.trim() || sending}
        >
          {sending ? (
            <ActivityIndicator size="small" color="white" />
          ) : (
            <Ionicons name="send" size={20} color="#14a800" />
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

  /* HEADER */

  header: {
    backgroundColor: '#14A800',
    paddingTop: 50,
    paddingBottom: 16,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  headerTextWrapper: {
    flex: 1,
    marginLeft: 8,
  },
  headerName: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  typingText: {
    fontSize: 12,
    color: '#14A800',
    fontStyle: 'italic',
    fontWeight: '500',
    color: 'white',
    marginTop: 2,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20, // circle
    backgroundColor: '#14A800',
  },
  callButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#14A800',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#14a800',
  },
  callButtonDisabled: {
    backgroundColor: '#F3F4F6',
    borderColor: '#E5E7EB',
  },

  /* MESSAGES */

  messagesList: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
  },
  messageContainer: {
    flexDirection: 'row',
    marginBottom: 12,
  },
  myMessage: {
    alignSelf: 'flex-end',
    flexDirection: 'row-reverse',
  },
  theirMessage: {
    alignSelf: 'flex-start',
  },
  messageAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  messageAvatarPlaceholder: {
    width: 28,
    height: 28,
    borderRadius: 14,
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
    backgroundColor: '#FFFFFF',
    borderBottomLeftRadius: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 2,
  },
  messageText: {
    fontSize: 15,
    lineHeight: 20,
  },
  myText: {
    color: '#FFFFFF',
  },
  theirText: {
    color: '#0F172A',
  },
  messageTime: {
    fontSize: 11,
    marginTop: 4,
  },
  myTime: {
    color: 'rgba(255,255,255,0.85)',
    alignSelf: 'flex-end',
  },
  theirTime: {
    color: '#64748B',
  },

  /* EMPTY */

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

  /* INPUT BAR */

  inputContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: 'rgba(226,232,240,0.9)',
    alignItems: 'center',
  },
  input: {
    flex: 1,
    backgroundColor: '#F1F5F9',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 8,
    maxHeight: 100,
    fontSize: 15,
    color: '#0F172A',
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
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
    backgroundColor: '#14a80050',
  },
});

export default DeliveryChatScreen;
