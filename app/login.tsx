import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
    ActivityIndicator,
    Animated,
    Keyboard,
    Platform,
    StatusBar,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-aware-scroll-view";

export default function LoginScreen() {
  const router = useRouter();
  const [matricule, setMatricule] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [matriculeError, setMatriculeError] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [matriculeFocused, setMatriculeFocused] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);

  // Animation
  const [shakeAnimation] = useState(new Animated.Value(0));

  const validateMatricule = (value: string) => {
    let formatted = value.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (formatted.length > 3) formatted = formatted.slice(0, 3) + "-" + formatted.slice(3);
    if (formatted.length > 7) formatted = formatted.slice(0, 7) + "-" + formatted.slice(7);
    if (formatted.length > 10) formatted = formatted.slice(0, 10) + "-" + formatted.slice(10);
    if (formatted.length > 15) formatted = formatted.slice(0, 15);
    setMatricule(formatted);

    const regex = /^[A-Z0-9]{3}-[A-Z0-9]{3}-[A-Z0-9]{2}-[0-9]{3}$/;
    const lastFive = formatted.replace(/-/g, "").slice(-5);
    if (formatted.length === 15) {
      if (!regex.test(formatted)) setMatriculeError("Format invalide");
      else if (!/^[0-9]{5}$/.test(lastFive))
        setMatriculeError("Les 5 derniers caractères doivent être des chiffres");
      else setMatriculeError("");
    } else setMatriculeError("");
  };

  const isFormValid = matricule.length >= 14 && matriculeError === "" && password.length > 0;

  const shakeError = () => {
    Animated.sequence([
      Animated.timing(shakeAnimation, { toValue: 10, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnimation, { toValue: -10, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnimation, { toValue: 10, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnimation, { toValue: 0, duration: 50, useNativeDriver: true })
    ]).start();
  };

  const handleLogin = async () => {
    if (!isFormValid) return;
    setLoading(true);
    setErrorMessage("");
    Keyboard.dismiss();

    try {
      const response = await fetch(
        "https://sogetrag.com/api/organes-api.php?action=login_user",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ matricule, password }),
        }
      );
      const data = await response.json();

      if (data.success) {
        const userData = data.user;
        const matriculeStore =
          userData.matricule_gen || userData.matricule || userData.id_membre || matricule;

        await AsyncStorage.setItem(
          "USER_LOGGED",
          JSON.stringify({ matricule: matriculeStore, infos: userData })
        );

        router.replace("/");
      } else {
        setErrorMessage(data.error || "Échec de la connexion");
        shakeError();
      }
    } catch (e) {
      console.log("Erreur:", e);
      setErrorMessage("Erreur serveur, réessayez plus tard");
      shakeError();
    }

    setLoading(false);
  };

  return (
    <>
      <StatusBar barStyle="dark-content" backgroundColor="#F2FFF7" />
      <KeyboardAwareScrollView
        contentContainerStyle={styles.container}
        enableOnAndroid={true}
        keyboardShouldPersistTaps="handled"
        extraScrollHeight={20}
        showsVerticalScrollIndicator={false}
      >
        {/* Background décor */}
        <View style={styles.bgCircle1} />
        <View style={styles.bgCircle2} />
        <View style={styles.bgCircle3} />

        {/* Logo card avec amélioration */}
        <View style={styles.logoCard}>
          <View style={styles.logoContainer}>
            <View style={styles.logoBox}>
              <Text style={styles.logoText}>A</Text>
              <View style={styles.logoDot} />
            </View>
          </View>
          <Text style={styles.logoTitle}>Espace Aeemciste</Text>
          <Text style={styles.logoSubtitle}>Connexion sécurisée</Text>
        </View>

        {/* Greeting */}
        <View style={styles.greetingContainer}>
          <Text style={styles.title}>As-salāmu ʿalaykum ! 👋</Text>
          <Text style={styles.subtitle}>
            Connectez-vous pour accéder à votre espace personnel et profiter de toutes les fonctionnalités.
          </Text>
        </View>

        {/* Formulaire */}
        <Animated.View style={[styles.formContainer, { transform: [{ translateX: shakeAnimation }] }]}>
          {/* Matricule Input */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>
              <Ionicons name="card-outline" size={14} color="#374151" /> Matricule
            </Text>
            <View style={[
              styles.inputWrapper, 
              matriculeFocused && styles.inputWrapperFocused,
              matriculeError && styles.inputWrapperError
            ]}>
              <View style={styles.inputIconContainer}>
                <Ionicons name="person-outline" size={20} color={matriculeFocused ? "#059669" : "#9CA3AF"} />
              </View>
              <TextInput
                value={matricule}
                onChangeText={validateMatricule}
                placeholder="XXX-XXX-XX-XXX"
                placeholderTextColor="#9CA3AF"
                maxLength={15}
                style={styles.input}
                onFocus={() => setMatriculeFocused(true)}
                onBlur={() => setMatriculeFocused(false)}
                autoCapitalize="characters"
              />
              {matricule.length > 0 && (
                <TouchableOpacity 
                  onPress={() => setMatricule("")}
                  style={styles.clearBtn}
                >
                  <Ionicons name="close-circle" size={20} color="#9CA3AF" />
                </TouchableOpacity>
              )}
            </View>
            {matriculeError && (
              <View style={styles.errorSmallContainer}>
                <Ionicons name="alert-circle" size={14} color="#DC2626" />
                <Text style={styles.errorSmall}>{matriculeError}</Text>
              </View>
            )}
            {!matriculeError && matricule.length > 0 && matricule.length < 15 && (
              <View style={styles.infoContainer}>
                <Ionicons name="information-circle-outline" size={14} color="#3B82F6" />
                <Text style={styles.infoText}>
                  {15 - matricule.length} caractère{15 - matricule.length > 1 ? 's' : ''} restant{15 - matricule.length > 1 ? 's' : ''}
                </Text>
              </View>
            )}
          </View>

          {/* Password Input */}
          <View style={styles.inputGroup}>
            <View style={styles.labelRow}>
              <Text style={styles.label}>
                <Ionicons name="lock-closed-outline" size={14} color="#374151" /> Mot de passe
              </Text>
              <TouchableOpacity>
                <Text style={styles.forgotText}>Mot de passe oublié ?</Text>
              </TouchableOpacity>
            </View>
            <View style={[
              styles.inputWrapper, 
              passwordFocused && styles.inputWrapperFocused
            ]}>
              <View style={styles.inputIconContainer}>
                <Ionicons name="key-outline" size={20} color={passwordFocused ? "#059669" : "#9CA3AF"} />
              </View>
              <TextInput
                value={password}
                onChangeText={setPassword}
                placeholder="Votre mot de passe"
                placeholderTextColor="#9CA3AF"
                secureTextEntry={!showPassword}
                style={styles.input}
                onFocus={() => setPasswordFocused(true)}
                onBlur={() => setPasswordFocused(false)}
              />
              <TouchableOpacity
                onPress={() => setShowPassword(!showPassword)}
                style={styles.showBtn}
              >
                <Ionicons 
                  name={showPassword ? "eye-off-outline" : "eye-outline"} 
                  size={22} 
                  color="#9CA3AF" 
                />
              </TouchableOpacity>
            </View>
          </View>

          {/* Error Message */}
          {errorMessage !== "" && (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle" size={20} color="#B91C1C" />
              <Text style={styles.errorText}>{errorMessage}</Text>
            </View>
          )}

          {/* Submit Button */}
          <TouchableOpacity
            style={[styles.submitBtn, !isFormValid && styles.submitDisabled]}
            onPress={handleLogin}
            disabled={!isFormValid || loading}
            activeOpacity={0.8}
          >
            {loading ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator color="#fff" size="small" />
                <Text style={styles.submitText}>Connexion en cours...</Text>
              </View>
            ) : (
              <View style={styles.submitContent}>
                <Text style={styles.submitText}>Se connecter</Text>
                <Ionicons name="arrow-forward" size={20} color="#fff" />
              </View>
            )}
          </TouchableOpacity>

          {/* Divider */}
          <View style={styles.divider}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>OU</Text>
            <View style={styles.dividerLine} />
          </View>

          {/* Alternative Actions */}
          <View style={styles.alternativeActions}>
            <TouchableOpacity style={styles.altBtn}>
              <Ionicons name="help-circle-outline" size={20} color="#059669" />
              <Text style={styles.altBtnText}>Aide à la connexion</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.altBtn}>
              <Ionicons name="mail-outline" size={20} color="#059669" />
              <Text style={styles.altBtnText}>Contacter le support</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>
            En vous connectant, vous acceptez nos{" "}
            <Text style={styles.footerLink}>conditions d'utilisation</Text> et notre{" "}
            <Text style={styles.footerLink}>politique de confidentialité</Text>.
          </Text>
        </View>

        {/* Version */}
        <Text style={styles.version}>Version 1.0.0</Text>
      </KeyboardAwareScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    padding: 20,
    backgroundColor: "#F2FFF7",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    paddingTop: Platform.OS === "android" ? 40 : 20,
  },

  // Background
  bgCircle1: { 
    position: "absolute", 
    top: -150, 
    left: -100, 
    width: 300, 
    height: 300, 
    backgroundColor: "rgba(187, 247, 208, 0.4)", 
    borderRadius: 200 
  },
  bgCircle2: { 
    position: "absolute", 
    bottom: -150, 
    right: -100, 
    width: 300, 
    height: 300, 
    backgroundColor: "rgba(167, 243, 208, 0.4)", 
    borderRadius: 200 
  },
  bgCircle3: { 
    position: "absolute", 
    top: "50%", 
    left: "50%", 
    width: 200, 
    height: 200, 
    backgroundColor: "rgba(209, 250, 229, 0.3)", 
    borderRadius: 100,
    transform: [{ translateX: -100 }, { translateY: -100 }]
  },

  // Logo Card
  logoCard: { 
    backgroundColor: "#fff", 
    padding: 24, 
    borderRadius: 24, 
    width: "100%", 
    maxWidth: 400,
    alignItems: "center", 
    marginBottom: 24, 
    borderWidth: 1, 
    borderColor: "#D1FAE5",
    shadowColor: "#059669",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 5
  },
  logoContainer: { 
    alignItems: "center", 
    marginBottom: 12,
    position: "relative"
  },
  logoBox: { 
    width: 80, 
    height: 80, 
    backgroundColor: "#059669", 
    borderRadius: 24, 
    alignItems: "center", 
    justifyContent: "center", 
    transform: [{ rotate: "3deg" }],
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 6,
    position: "relative"
  },
  logoDot: {
    position: "absolute",
    bottom: 8,
    right: 8,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: "#10B981",
    borderWidth: 2,
    borderColor: "#fff"
  },
  logoText: { 
    color: "#fff", 
    fontSize: 40, 
    fontWeight: "bold", 
    transform: [{ rotate: "-3deg" }] 
  },
  logoTitle: { 
    fontWeight: "bold", 
    fontSize: 24, 
    color: "#059669",
    marginBottom: 4
  },
  logoSubtitle: {
    fontSize: 13,
    color: "#6B7280",
    fontWeight: "500"
  },

  // Greeting
  greetingContainer: {
    width: "100%",
    maxWidth: 400,
    marginBottom: 24
  },
  title: { 
    fontSize: 28, 
    fontWeight: "bold", 
    color: "#1F2937",
    marginBottom: 8
  },
  subtitle: { 
    fontSize: 15, 
    color: "#6B7280", 
    lineHeight: 22
  },

  // Form
  formContainer: {
    width: "100%",
    maxWidth: 400
  },
  inputGroup: {
    marginBottom: 20
  },
  label: { 
    fontSize: 14, 
    fontWeight: "600", 
    color: "#374151", 
    marginBottom: 8,
    flexDirection: "row",
    alignItems: "center"
  },
  labelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8
  },
  forgotText: {
    fontSize: 13,
    color: "#059669",
    fontWeight: "600"
  },
  inputWrapper: { 
    width: "100%", 
    backgroundColor: "#fff", 
    borderRadius: 14,
    borderWidth: 2, 
    borderColor: "#E5E7EB",
    flexDirection: "row",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2
  },
  inputWrapperFocused: {
    borderColor: "#059669",
    shadowColor: "#059669",
    shadowOpacity: 0.15,
    elevation: 4
  },
  inputWrapperError: {
    borderColor: "#EF4444"
  },
  inputIconContainer: {
    paddingLeft: 16,
    paddingRight: 8
  },
  input: { 
    flex: 1,
    padding: 16,
    paddingLeft: 0,
    fontSize: 16, 
    fontWeight: "500",
    color: "#1F2937"
  },
  clearBtn: {
    paddingHorizontal: 12
  },
  showBtn: { 
    paddingRight: 16,
    paddingLeft: 8
  },
  
  // Error & Info Messages
  errorSmallContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 6,
    gap: 4
  },
  errorSmall: { 
    color: "#DC2626", 
    fontSize: 13,
    fontWeight: "500"
  },
  infoContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 6,
    gap: 4
  },
  infoText: {
    color: "#3B82F6",
    fontSize: 13,
    fontWeight: "500"
  },
  errorBox: { 
    marginBottom: 20,
    padding: 14, 
    backgroundColor: "#FEE2E2", 
    borderRadius: 12, 
    borderWidth: 1, 
    borderColor: "#FECACA",
    flexDirection: "row",
    alignItems: "center",
    gap: 10
  },
  errorText: { 
    color: "#B91C1C", 
    fontSize: 14,
    fontWeight: "500",
    flex: 1
  },

  // Submit Button
  submitBtn: { 
    backgroundColor: "#059669", 
    padding: 16, 
    borderRadius: 14, 
    marginTop: 8,
    shadowColor: "#059669",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6
  },
  submitDisabled: { 
    backgroundColor: "#9CA3AF",
    shadowOpacity: 0.1
  },
  loadingContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12
  },
  submitContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8
  },
  submitText: { 
    color: "#fff", 
    fontSize: 17, 
    fontWeight: "bold" 
  },

  // Divider
  divider: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 24
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: "#E5E7EB"
  },
  dividerText: {
    marginHorizontal: 16,
    color: "#9CA3AF",
    fontSize: 13,
    fontWeight: "600"
  },

  // Alternative Actions
  alternativeActions: {
    gap: 12,
    marginBottom: 24
  },
  altBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#fff",
    padding: 14,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: "#D1FAE5",
    gap: 8
  },
  altBtnText: {
    color: "#059669",
    fontSize: 15,
    fontWeight: "600"
  },

  // Footer
  footer: {
    marginTop: 24,
    paddingHorizontal: 20
  },
  footerText: {
    fontSize: 12,
    color: "#9CA3AF",
    textAlign: "center",
    lineHeight: 18
  },
  footerLink: {
    color: "#059669",
    fontWeight: "600"
  },
  version: {
    marginTop: 16,
    fontSize: 11,
    color: "#D1D5DB",
    textAlign: "center"
  }
});