pipeline {
    agent any

    tools {
        nodejs 'NodeJS'
    }

    stages {

        stage('Checkout') {
            steps {
                echo 'Checking out Desk Dine project'
            }
        }

        stage('Install Dependencies') {
            steps {
                sh 'npm install'
            }
        }

        stage('SonarQube Analysis') {
            steps {
                withSonarQubeEnv('SonarQube') {
                    script {
                        def scannerHome = tool 'SonarScanner'

                        sh """
                            ${scannerHome}/bin/sonar-scanner \
                            -Dsonar.projectKey=desk-dine \
                            -Dsonar.projectName=Desk-Dine \
                            -Dsonar.sources=. \
                            -Dsonar.exclusions=node_modules/**,coverage/**
                        """
                    }
                }
            }
        }

        stage('Complete') {
            steps {
                echo 'SonarQube analysis completed!'
            }
        }
    }
}

