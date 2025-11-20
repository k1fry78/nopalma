import React, { useState } from 'react';
import { useApp } from '../contexts/AppContextVille';
import { View, Text, StyleSheet, TextInput, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { Button } from 'react-native-paper';
import { Colors } from '../constants/Theme';
import { Linking } from 'react-native';
const SUPPORT_PHONE = '+221 775310699'; // Remplace par ton vrai numéro

export default function SupportScreen() {
	const [title, setTitle] = useState('');
	const [message, setMessage] = useState('');
	const [sending, setSending] = useState(false);
	const { user } = useApp();

	const handleSend = async () => {
		if (!title.trim()) {
			Alert.alert('Erreur', 'Merci de saisir un sujet.');
			return;
		}
		if (!message.trim()) {
			Alert.alert('Erreur', 'Merci de saisir un message.');
			return;
		}
		let name = 'Anonyme';
		let email = '';
		if (user) {
			name = user.nom || user.name || 'Non renseigné';
			email = user.email || 'Non renseigné';
		}
		const supportEmail = 'lissac.romain@gmail.com'; // Mets ici ton email de support
		const subject = encodeURIComponent(title);
		const body = encodeURIComponent(
			`Nom: ${name}\nEmail: ${email}\n\nMessage:\n${message}`
		);
		const mailto = `mailto:${supportEmail}?subject=${subject}&body=${body}`;
		try {
			await Linking.openURL(mailto);
		} catch (e) {
			Alert.alert('Erreur', "Impossible d'ouvrir l'application mail.");
		}
	};

	return (
		<KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
			<View style={styles.container}>
				<Text style={styles.title}>Contacter le support</Text>
				<Text style={styles.desc}>Explique ton problème ou ta question, nous te répondrons rapidement par mail.</Text>
				<TextInput
					style={[styles.input, { minHeight: 40, marginBottom: 12 }]}
					placeholder="Sujet du message"
					value={title}
					onChangeText={setTitle}
					maxLength={100}
				/>
				<TextInput
					style={styles.input}
					placeholder="Écris ton message ici..."
					value={message}
					onChangeText={setMessage}
					multiline
					numberOfLines={5}
					maxLength={500}
				/>
				<Button
					mode="contained"
					onPress={handleSend}
					loading={sending}
					disabled={sending}
					style={styles.button}
				>
					Envoyer
				</Button>
				<View style={styles.footer}>
					<Text style={styles.footerText}>Ou contacte-nous directement :</Text>
					<Text style={styles.phone}>{SUPPORT_PHONE}</Text>
				</View>
			</View>
		</KeyboardAvoidingView>
	);
}

const styles = StyleSheet.create({
	container: {
		flex: 1,
		padding: 24,
		backgroundColor: '#fff',
		justifyContent: 'center',
	},
	title: {
		fontSize: 22,
		fontWeight: 'bold',
		color: Colors.primary,
		marginBottom: 12,
		textAlign: 'center',
	},
	desc: {
		fontSize: 15,
		color: Colors.textMuted,
		marginBottom: 18,
		textAlign: 'center',
	},
	input: {
		borderWidth: 1,
		borderColor: Colors.primary,
		borderRadius: 10,
		padding: 12,
		minHeight: 100,
		marginBottom: 18,
		fontSize: 16,
		backgroundColor: '#fafafa',
		textAlignVertical: 'top',
	},
	button: {
		borderRadius: 10,
		marginBottom: 32,
	},
	footer: {
		alignItems: 'center',
		marginTop: 24,
	},
	footerText: {
		color: Colors.textMuted,
		fontSize: 14,
		marginBottom: 4,
	},
	phone: {
		color: Colors.primary,
		fontWeight: 'bold',
		fontSize: 18,
	},
});
